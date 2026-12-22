# two-people-only-game

Two people, one cat. Adopt a cat together, work shifts, and go broke finding out what it likes. The house keeps running while nobody is online.

## Run it

```sh
npm install
npm run dev
```

`npm run dev` starts the Convex backend and the web app together, then opens on http://localhost:3000. Without a Convex account, the backend runs on your machine.

Open the page in two browsers. One player adopts the cat, and the other joins with the house code.

## How it works

- **Three tables:** `users`, `households` and `events`, in `convex/schema.ts`.
- **Needs are calculated.** The house stores a level and a time, and `needLevel` in `convex/lib/catalog.ts` works out the value now. Idle houses run nothing.
- **Moments are scheduled.** Deliveries, shift ends and hunger alarms are each one scheduled function in `convex/house.ts`.
- **Tastes stay secret.** The server decides what the cat likes and never sends unlearned tastes to the browser.
- **Rankings** use the Convex Aggregate component, and **worldwide totals** use Sharded Counter, both in `convex/stats.ts`.

Prices, pay and timings are all in `convex/lib/catalog.ts`.
