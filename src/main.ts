import { ConvexClient } from "convex/browser";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  ARENA_WIDTH,
  GROUND_Y,
  HEARTBEAT_MS,
  MAX_HP,
  MAX_X,
  MIN_X,
  PUNCH_COOLDOWN_MS,
  ROLE,
  SPAWN,
  STALE_MS,
  type Facing,
  type Pose,
  type Seat,
} from "../convex/rules";
import { drawArena, drawFighter } from "./draw";

type Arena = FunctionReturnType<typeof api.game.arena>;
type Fighter = NonNullable<NonNullable<Arena>["A"]>;
type Me = { playerId: Id<"players">; token: string };

const SEATS: Seat[] = ["A", "B"];
const otherSeat = (seat: Seat): Seat => (seat === "A" ? "B" : "A");

const SPEED = 320; // arena units per second
const JUMP_SPEED = 760;
const GRAVITY = 2000;
const BODY_WIDTH = 48; // fighters can't stand closer than this
const SEND_EVERY_MS = 70;
const PUNCH_SHOW_MS = 200;
const HURT_SHOW_MS = 250;
const KNOCKBACK = 520;

// ---------------------------------------------------------------- Page

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const canvas = byId<HTMLCanvasElement>("arena");
const ctx = canvas.getContext("2d")!;
const ui = {
  hud: byId("hud"),
  panel: byId("panel"),
  panelTitle: byId("panel-title"),
  panelText: byId("panel-text"),
  panelError: byId("panel-error"),
  joinForm: byId<HTMLFormElement>("join-form"),
  nameInput: byId<HTMLInputElement>("name-input"),
  rematch: byId<HTMLButtonElement>("rematch"),
  help: byId("help"),
  helpText: byId("help-text"),
  leave: byId<HTMLButtonElement>("leave"),
  mode: byId("mode"),
  name: { A: byId("name-A"), B: byId("name-B") },
  hp: { A: byId("hp-A"), B: byId("hp-B") },
  tag: { A: byId("tag-A"), B: byId("tag-B") },
};

// Use HTML-in-Canvas when the browser has it (Chrome 157+). Add ?fallback to
// the URL to try the other path.
const native =
  !new URLSearchParams(location.search).has("fallback") &&
  "drawElementImage" in CanvasRenderingContext2D.prototype &&
  "requestPaint" in HTMLCanvasElement.prototype;

if (!native) {
  // Canvas children are invisible fallback content in these browsers, so move
  // them to a layer over the canvas.
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.append(...Array.from(canvas.children));
  canvas.after(overlay);
}
ui.mode.textContent = native
  ? "Menus and names are HTML drawn into the canvas with HTML-in-Canvas."
  : "This browser can't draw HTML into a canvas yet, so menus sit on top of it. Chrome 157+ draws them inside.";

new ResizeObserver(([entry]) => {
  canvas.width = Math.round(entry.contentRect.width * devicePixelRatio);
  canvas.height = Math.round(entry.contentRect.height * devicePixelRatio);
}).observe(canvas);

// ---------------------------------------------------------------- State

const client = new ConvexClient(import.meta.env.VITE_CONVEX_URL);

/** undefined while loading, null when no game has been played yet. */
let arena: Arena | undefined;
let me = loadMe();
let seat: Seat | null = null;
let clockOffset = 0;

/** This browser's own fighter. It moves here and reports to the server. */
const local = {
  x: SPAWN.A.x,
  y: 0,
  vy: 0,
  knock: 0,
  facing: 1 as Facing,
  pose: "idle" as Pose,
  punchUntil: 0,
  lastPunch: -Infinity,
  hurtUntil: 0,
};

/** What's drawn for each seat: smoothed positions and short effects. */
const view = {
  A: { id: "", x: SPAWN.A.x, y: 0, hp: MAX_HP, lastPunchAt: 0, punchUntil: 0, hurtUntil: 0 },
  B: { id: "", x: SPAWN.B.x, y: 0, hp: MAX_HP, lastPunchAt: 0, punchUntil: 0, hurtUntil: 0 },
};

function loadMe(): Me | null {
  try {
    return JSON.parse(sessionStorage.getItem("whos-right:player") ?? "null");
  } catch {
    return null;
  }
}

function saveMe(value: Me | null) {
  if (value) sessionStorage.setItem("whos-right:player", JSON.stringify(value));
  else sessionStorage.removeItem("whos-right:player");
}

const serverNow = () => Date.now() + clockOffset;
const isPresent = (f: Fighter | null | undefined): f is Fighter =>
  !!f && serverNow() - f.lastSeen <= STALE_MS;

// ---------------------------------------------------------------- Server sync

client.onUpdate(
  api.game.arena,
  {},
  (next) => {
    const now = performance.now();
    const newRound =
      !arena || !next || arena.id !== next.id || arena.status !== next.status;
    arena = next;
    for (const s of SEATS) {
      const f = next?.[s];
      const v = view[s];
      if (!f || !next) continue;
      const hp = s === "A" ? next.hpA : next.hpB;
      if (v.id !== f.id || newRound) {
        Object.assign(v, { id: f.id, x: f.x, y: f.y, hp, lastPunchAt: f.lastPunchAt });
        continue;
      }
      if (f.lastPunchAt !== v.lastPunchAt) {
        v.lastPunchAt = f.lastPunchAt;
        v.punchUntil = now + PUNCH_SHOW_MS;
      }
      if (hp < v.hp) {
        v.hurtUntil = now + HURT_SHOW_MS;
        if (s === seat) {
          // Knocked back, away from the other fighter.
          const other = view[otherSeat(s)];
          local.knock = other.x > local.x ? -KNOCKBACK : KNOCKBACK;
          local.hurtUntil = now + HURT_SHOW_MS;
        }
      }
      v.hp = hp;
    }
    sync(newRound);
  },
  (error) => console.error("Lost the arena subscription", error),
);

/** Work out which seat is ours, and put our fighter on its spawn when a round starts. */
function sync(newRound = false) {
  const next =
    arena && me
      ? SEATS.find((s) => arena?.[s]?.id === me?.playerId) ?? null
      : null;
  if (next && (next !== seat || newRound) && arena?.status !== "finished") {
    Object.assign(local, {
      x: SPAWN[next].x,
      y: 0,
      vy: 0,
      knock: 0,
      facing: SPAWN[next].facing,
      pose: "idle",
    });
  }
  seat = next;
  updateUi();
}

async function heartbeat() {
  const sent = Date.now();
  // Joining can finish while this is in flight, so only forget the player
  // this heartbeat was actually sent as.
  const sentAs = me;
  try {
    const result = await client.mutation(api.game.heartbeat, sentAs ?? {});
    clockOffset = result.now - (sent + Date.now()) / 2;
    if (sentAs && me === sentAs && !result.known) {
      me = null;
      saveMe(null);
      sync();
    }
  } catch (error) {
    console.warn("Heartbeat failed", error);
  }
}
void heartbeat();
setInterval(heartbeat, HEARTBEAT_MS);

let lastSent = "";
let lastSentAt = 0;
let sending = false;

/** Report our fighter's pose, at most every SEND_EVERY_MS unless forced. */
function sendMove(force = false) {
  if (!me || !seat) return;
  const pose = {
    x: Math.round(local.x),
    y: Math.round(local.y),
    facing: local.facing,
    pose: local.pose,
  };
  const key = JSON.stringify(pose);
  const now = performance.now();
  if (key === lastSent) return;
  if (!force && (sending || now - lastSentAt < SEND_EVERY_MS)) return;
  lastSent = key;
  lastSentAt = now;
  sending = true;
  client
    .mutation(api.game.move, { ...me, ...pose })
    .catch((error) => console.warn("Move failed", error))
    .finally(() => (sending = false));
}

// ---------------------------------------------------------------- Menus

function showError(error: unknown) {
  ui.panelError.hidden = !error;
  ui.panelError.textContent =
    error instanceof ConvexError
      ? String(error.data)
      : error
        ? "Something went wrong. Try again."
        : "";
  if (error && !(error instanceof ConvexError)) console.error(error);
}

ui.nameInput.value = localStorage.getItem("whos-right:name") ?? "";

ui.joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = ui.nameInput.value.trim();
  localStorage.setItem("whos-right:name", name);
  showError(null);
  try {
    me = await client.mutation(api.game.join, { name, ...me });
    saveMe(me);
    ui.nameInput.blur();
    sync(true);
  } catch (error) {
    showError(error);
  }
});

ui.rematch.addEventListener("click", async () => {
  if (!me) return;
  showError(null);
  try {
    await client.mutation(api.game.rematch, me);
  } catch (error) {
    showError(error);
  }
});

ui.leave.addEventListener("click", async () => {
  if (!me) return;
  try {
    await client.mutation(api.game.leave, me);
  } catch (error) {
    showError(error);
  }
});

const CONTROLS = "Move: A/D or ←/→ · Jump: W or ↑ · Punch: J or Space · Block: K or ↓";

function updateUi() {
  const a = arena;
  for (const s of SEATS) {
    const f = a?.[s];
    const present = isPresent(f);
    const hp = a ? (s === "A" ? a.hpA : a.hpB) : MAX_HP;
    ui.name[s].textContent = present ? f.name : "Empty seat";
    ui.hp[s].style.width = `${(hp / MAX_HP) * 100}%`;
    ui.hp[s].parentElement?.setAttribute("aria-valuenow", String(hp));
    ui.tag[s].hidden = !present;
    ui.tag[s].textContent = present ? f.name : "";
    ui.tag[s].classList.toggle("you", s === seat);
  }

  let title = "Who's right?";
  let text = "One good guy, one bad guy. They fight until we know who's right.";
  let showPanel = true;
  let canJoin = false;
  const winner = a?.winner ?? null;
  const verdict = winner ? `The ${ROLE[winner]} was right!` : "";
  const winnerName = winner ? (a?.[winner]?.name ?? "The winner") : "";

  if (a === undefined) {
    text = "Loading the arena…";
  } else if (seat) {
    const other = otherSeat(seat);
    if (a?.status === "finished") {
      title = verdict;
      text = winner === seat ? "You win." : `${winnerName} wins.`;
    } else if (!isPresent(a?.[other])) {
      title = `You're the ${ROLE[seat]}`;
      text =
        a?.status === "playing"
          ? `The ${ROLE[other]} left. Waiting for someone to take their seat.`
          : "Waiting for someone to fight you. Send this page to a friend.";
    } else {
      showPanel = false;
    }
  } else {
    const open = SEATS.filter((s) => !isPresent(a?.[s]));
    canJoin = open.length > 0;
    if (a?.status === "finished") {
      title = verdict;
      text = canJoin
        ? `${winnerName} wins. A seat is open: take it to fight next.`
        : `${winnerName} wins. Waiting for a rematch.`;
    } else if (a?.status === "playing" && open.length === 1) {
      title = "A seat is open";
      text = `The ${ROLE[open[0]]} left. Take their seat to start a new fight.`;
    } else if (canJoin) {
      text += " Take a seat to join.";
    } else {
      showPanel = false;
    }
  }

  ui.panel.hidden = !showPanel;
  ui.panelTitle.textContent = title;
  ui.panelText.textContent = text;
  ui.joinForm.hidden = !canJoin;
  ui.rematch.hidden = !(seat && a?.status === "finished");
  if (!showPanel) showError(null);
  ui.leave.hidden = !seat;
  ui.helpText.textContent = seat ? `You're the ${ROLE[seat]}. ${CONTROLS}` : CONTROLS;
}
setInterval(updateUi, 500);

// ---------------------------------------------------------------- Input

type Action = "left" | "right" | "jump" | "punch" | "block";
const KEYS: Record<string, Action> = {
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  KeyW: "jump",
  ArrowUp: "jump",
  KeyJ: "punch",
  Space: "punch",
  KeyK: "block",
  KeyS: "block",
  ArrowDown: "block",
};
const held = new Set<Action>();
let wantJump = false;

window.addEventListener("keydown", (event) => {
  const action = KEYS[event.code];
  if (!action || !seat || event.target instanceof HTMLInputElement) return;
  event.preventDefault();
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  if (event.repeat) return;
  held.add(action);
  if (action === "jump") wantJump = true;
  if (action === "punch") throwPunch();
});
window.addEventListener("keyup", (event) => {
  const action = KEYS[event.code];
  if (action) held.delete(action);
});
window.addEventListener("blur", () => held.clear());

function throwPunch() {
  const now = performance.now();
  // A little slower than the server's cooldown, so network jitter doesn't eat punches.
  if (!me || now - local.lastPunch < PUNCH_COOLDOWN_MS + 40 || held.has("block")) return;
  local.lastPunch = now;
  local.punchUntil = now + PUNCH_SHOW_MS;
  local.pose = "punch";
  // The server judges the punch from the latest poses, so send ours first.
  sendMove(true);
  client.mutation(api.game.punch, me).catch((error) => console.warn("Punch failed", error));
}

// ---------------------------------------------------------------- Game loop

function moveLocal(dt: number, now: number) {
  if (!seat) return;
  const other = arena?.[otherSeat(seat)];
  const them = view[otherSeat(seat)];
  const blocking = held.has("block") && local.y === 0;

  let dir = 0;
  if (!blocking) {
    if (held.has("left")) dir -= 1;
    if (held.has("right")) dir += 1;
  }
  if (wantJump && local.y === 0 && !blocking) local.vy = JUMP_SPEED;
  wantJump = false;

  local.y = Math.max(0, local.y + local.vy * dt);
  local.vy = local.y === 0 ? 0 : local.vy - GRAVITY * dt;
  local.x += (dir * SPEED + local.knock) * dt;
  local.knock *= Math.exp(-dt * 10);
  if (Math.abs(local.knock) < 5) local.knock = 0;

  if (isPresent(other)) {
    // Bodies can't overlap, but you can jump over the other fighter.
    const gap = local.x - them.x;
    if (Math.abs(gap) < BODY_WIDTH && Math.abs(local.y - them.y) < 70) {
      local.x = them.x + (gap >= 0 ? 1 : -1) * BODY_WIDTH;
    }
    // Always face the other fighter.
    if (them.x !== local.x) local.facing = them.x > local.x ? 1 : -1;
  } else if (dir) {
    local.facing = dir as Facing;
  }
  local.x = Math.min(MAX_X, Math.max(MIN_X, local.x));

  local.pose =
    now < local.punchUntil
      ? "punch"
      : blocking
        ? "block"
        : local.y > 0
          ? "jump"
          : dir
            ? "walk"
            : "idle";
}

function smoothOthers(dt: number) {
  const k = 1 - Math.exp(-dt * 18);
  for (const s of SEATS) {
    const v = view[s];
    if (s === seat) {
      v.x = local.x;
      v.y = local.y;
      continue;
    }
    const f = arena?.[s];
    if (!f) continue;
    v.x += (f.x - v.x) * k;
    v.y += (f.y - v.y) * k;
  }
}

function paint() {
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.clientHeight;
  if (!cssWidth || !canvas.width) return;
  const ratio = canvas.width / cssWidth; // canvas pixels per CSS pixel
  const scale = cssWidth / ARENA_WIDTH; // CSS pixels per arena unit
  const now = performance.now();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
  drawArena(ctx);
  for (const s of SEATS) {
    const f = arena?.[s];
    if (!isPresent(f)) continue;
    const mine = s === seat;
    const v = view[s];
    drawFighter(ctx, {
      seat: s,
      x: v.x,
      y: v.y,
      facing: mine ? local.facing : f.facing,
      pose: mine ? local.pose : now < v.punchUntil ? "punch" : f.pose,
      hurt: now < (mine ? local.hurtUntil : v.hurtUntil),
      time: now / 1000,
    });
  }

  // The HTML parts, positioned in CSS pixels.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  place(ui.hud, (cssWidth - ui.hud.offsetWidth) / 2, 10, ratio);
  for (const s of SEATS) {
    const tag = ui.tag[s];
    if (tag.hidden) continue;
    const v = view[s];
    place(
      tag,
      v.x * scale - tag.offsetWidth / 2,
      (GROUND_Y - v.y - 200) * scale - tag.offsetHeight / 2,
      ratio,
    );
  }
  place(
    ui.panel,
    (cssWidth - ui.panel.offsetWidth) / 2,
    (cssHeight - ui.panel.offsetHeight) / 2 + 12,
    ratio,
  );
  place(
    ui.help,
    (cssWidth - ui.help.offsetWidth) / 2,
    cssHeight - ui.help.offsetHeight - 10,
    ratio,
  );
}

/** Draw an HTML element into the canvas, or move it there in the overlay. */
function place(element: HTMLElement, x: number, y: number, ratio: number) {
  if (element.hidden) return;
  if (native) {
    try {
      // Drawing also moves the element's hit area, so clicks and typing work.
      ctx.drawElementImage(element, Math.round(x * ratio), Math.round(y * ratio));
    } catch {
      // Not snapshotted yet (just un-hidden). It will draw next frame.
    }
  } else {
    element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}

let lastFrame = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  moveLocal(dt, now);
  sendMove();
  smoothOthers(dt);
  if (native) canvas.requestPaint();
  else paint();
  requestAnimationFrame(frame);
}
if (native) canvas.addEventListener("paint", paint);
requestAnimationFrame(frame);
