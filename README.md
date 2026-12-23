# two-people-only-game

Two people, one cat or dog, one flat in a small German town. Walk around, order food, carry it to the bowl, and go broke finding out what it likes. The flat keeps running while nobody is online.

The game is made for a laptop: walk with WASD or the arrow keys, use things with E, put them down with Q. Hold Shift to run and C to crouch, jump with Space, dodge with F, and gesture with the number keys. G shows them all. In town, drag to look around and open the map with M.

## Run it

```sh
pnpm install
pnpm run dev
```

`pnpm run dev` starts the Convex backend and the web app together, then opens on http://localhost:3000. Without a Convex account, the backend runs on your machine.

Open the page in two browsers. One player adopts a pet and copies the invite link, and the other opens it.

`pnpm test` runs the tests for the game's rules. It needs Node 22.18 or newer.

## Put it online

The web app is a static page, so it can be served from Convex or Cloudflare.

**Convex**, for now, through the Static Hosting component:

```sh
pnpm run deploy:convex
```

This updates the backend, builds the page and publishes it at `https://your-deployment.convex.site`. It uses the deployment that `pnpm exec convex dev` is set to.

**Cloudflare Workers**, set up in `wrangler.jsonc`. The Convex address is built into the page, so set it when you deploy:

```sh
VITE_CONVEX_URL=https://your-deployment.convex.cloud pnpm run deploy
```

Wrangler runs through `pnpm dlx` at a fixed version and asks you to sign in to Cloudflare the first time. This deploys only the web app, not the backend.

## How it works

- **Four tables:** `users`, `households`, `events` and `posts`, in `convex/schema.ts`.
- **Everyone chooses who they are** before they do anything else: gender, one of 24 people, colors, clothes, height, build and glasses. Any gender goes with any look, and the wardrobe changes all of it later. The options are in `convex/lib/look.ts`. To add a person, add them there and in `src/game/world/bodies.ts`, with a model in `public/models` and three pictures in `public/people`.
- **Exactly two people** live in a flat, and only an invite gets you in. The invite changes when someone moves out, and a flat disappears when the last person leaves. See `convex/lib/residents.ts`.
- **Walking is live.** A browser sends its position at most five times a second, and only while something changes. See `convex/presence.ts` and `src/game/use-presence.ts`.
- **Moves** are in `src/game/features/moves`: `movement.ts` decides where a body goes, `animate.ts` mixes the animations, and `moves.ts` lists every move. To add one, put its animation in `public/models/moves-a.glb` and `moves-b.glb` and a line in `moves.ts`. The partner is told the move's name along with where you are.
- **Neighbours** are other pairs in the same building. They see a door, a light and a doormat, and nothing else. See `convex/neighbours.ts`.
- **The flat is furnished with scanned models and materials** from `public/models`, `public/textures` and `public/light`, about 11 MB, loaded by `src/game/world/real.tsx`. `baked.tsx` joins the furniture so it draws quickly, and `finish.tsx` adds soft contact shadows and turns them off on a slow computer. Sources and licences are in [CREDITS.md](CREDITS.md).
- **Pets come in many looks**, listed in `convex/lib/petLooks.ts`. A look is a coat from `public/coats` on a body from `public/models`, with its picture in `public/looks`. A new coat needs one line there. A new body also needs its size and steps in `src/game/world/pet.tsx`, and a model with the movements `Idle`, `Walk`, `Sit` and `Eat`. Only the pet you look at is downloaded, about 1 to 2 MB.
- **The town is Soltau**, about 8 MB, loaded the first time you go out. `public/soltau` holds open map data: every house outline, road, stream and tree in the area. `src/game/outdoors` builds the houses, streets and landmarks from it while the game runs. The map and the street are the same scene, seen from above or from the pavement. Shops have made-up names; the supermarket's sign is `SUPERMARKET` in `places.ts`.
- **Needs are calculated.** The house stores a level and a time, and `needLevel` in `convex/lib/catalog.ts` works out the value now. Idle houses run nothing.
- **Moments are scheduled.** Deliveries, shift ends and hunger alarms are each one scheduled function in `convex/house.ts`.
- **Tastes stay secret.** The server decides what the pet likes and never sends unlearned tastes to the browser.
- **Rankings** use the Convex Aggregate component, and **worldwide totals** use Sharded Counter, both in `convex/stats.ts`.

Prices, pay and timings are all in `convex/lib/catalog.ts`.
