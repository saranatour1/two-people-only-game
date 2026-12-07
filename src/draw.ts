import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y, type Facing, type Pose, type Seat } from "../convex/rules";

export type FighterLook = {
  seat: Seat;
  x: number;
  /** Height above the floor. */
  y: number;
  facing: Facing;
  pose: Pose;
  /** True for a moment after taking a hit. */
  hurt: boolean;
  /** Seconds, used to animate walking and breathing. */
  time: number;
};

const LOOKS = {
  A: { body: "#f7f3e8", outline: "#27406b", accent: "#3d7be0", eye: "#27406b" },
  B: { body: "#2c2138", outline: "#0f0a14", accent: "#c2362b", eye: "#ff4a3d" },
} as const;

/** Sky that runs from a bright side (good) to a dark side (bad), and the floor. */
export function drawArena(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, ARENA_WIDTH, 0);
  sky.addColorStop(0, "#a9dcff");
  sky.addColorStop(0.45, "#c9b6e4");
  sky.addColorStop(0.55, "#8a4f7d");
  sky.addColorStop(1, "#3a0f1f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Distant hills, light on the left and dark on the right.
  ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
  hill(ctx, 160, 220, 210);
  ctx.fillStyle = "rgba(20, 0, 10, 0.3)";
  hill(ctx, 800, 240, 190);

  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  floor.addColorStop(0, "#4a4458");
  floor.addColorStop(1, "#23202c");
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 3);
}

function hill(ctx: CanvasRenderingContext2D, cx: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_Y, rx, ry, 0, Math.PI, 0);
  ctx.fill();
}

export function drawFighter(ctx: CanvasRenderingContext2D, f: FighterLook) {
  const look = LOOKS[f.seat];
  const feetY = GROUND_Y - f.y;

  // Shadow stays on the floor and shrinks while jumping.
  const shadow = Math.max(0.35, 1 - f.y / 400);
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 4, 34 * shadow, 7 * shadow, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, feetY);
  ctx.scale(f.facing, 1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const body = f.hurt ? "#ff8a80" : look.body;
  const breathe = f.pose === "idle" ? Math.sin(f.time * 3) * 2 : 0;
  const swing = f.pose === "walk" ? Math.sin(f.time * 12) * 14 : 0;

  // Legs.
  limbs(ctx, look.outline, 13);
  limbs(ctx, body, 8);
  function limbs(c: CanvasRenderingContext2D, color: string, width: number) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    if (f.pose === "jump") {
      c.moveTo(-6, -68); c.lineTo(-22, -40); c.lineTo(-10, -18);
      c.moveTo(6, -68); c.lineTo(20, -46); c.lineTo(10, -22);
    } else {
      c.moveTo(-6, -68); c.lineTo(-10 - swing, 0);
      c.moveTo(6, -68); c.lineTo(10 + swing, 0);
    }
    c.stroke();
  }

  // Torso.
  const top = -128 + breathe;
  ctx.fillStyle = body;
  ctx.strokeStyle = look.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-19, top, 38, 64, 14);
  ctx.fill();
  ctx.stroke();
  // Belt in the fighter's color.
  ctx.fillStyle = look.accent;
  ctx.fillRect(-19, -76, 38, 8);

  // Arms: [shoulder -> elbow -> fist] for the back and front arm.
  const shoulderY = top + 14;
  let back: number[];
  let front: number[];
  switch (f.pose) {
    case "punch":
      back = [-4, shoulderY, -16, shoulderY + 22, 4, shoulderY + 18];
      front = [6, shoulderY, 34, shoulderY - 2, 62, shoulderY - 4];
      break;
    case "block":
      back = [-4, shoulderY, 14, shoulderY + 4, 20, shoulderY - 26];
      front = [6, shoulderY, 26, shoulderY + 10, 30, shoulderY - 22];
      break;
    case "jump":
      back = [-4, shoulderY, -24, shoulderY - 10, -30, shoulderY - 34];
      front = [6, shoulderY, 26, shoulderY - 8, 32, shoulderY - 32];
      break;
    default:
      back = [-4, shoulderY, -14, shoulderY + 26, 6, shoulderY + 20];
      front = [6, shoulderY, 22, shoulderY + 22, 30, shoulderY + 6];
  }
  for (const arm of [back, front]) {
    for (const [color, width] of [[look.outline, 12], [body, 7]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(arm[0], arm[1]);
      ctx.lineTo(arm[2], arm[3]);
      ctx.lineTo(arm[4], arm[5]);
      ctx.stroke();
    }
    ctx.fillStyle = look.accent;
    ctx.strokeStyle = look.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(arm[4], arm[5], f.pose === "punch" && arm === front ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head.
  const headY = top - 20;
  ctx.fillStyle = body;
  ctx.strokeStyle = look.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, headY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = look.eye;
  ctx.beginPath();
  ctx.arc(7, headY - 3, 3, 0, Math.PI * 2);
  ctx.arc(-1, headY - 3, 3, 0, Math.PI * 2);
  ctx.fill();

  if (f.seat === "A") {
    // Halo.
    ctx.strokeStyle = "#f2c94c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, headY - 30, 16, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Horns.
    ctx.fillStyle = look.accent;
    ctx.strokeStyle = look.outline;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, headY - 15);
      ctx.lineTo(side * 18, headY - 34);
      ctx.lineTo(side * 15, headY - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
