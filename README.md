# two-people-only-game
very mind boggling game, only two people can play the game at a time, you can join in if someone else disconnects 

## How it plays

One good guy, one bad guy. They fight until one runs out of health, and then we know who's right. Everyone else watches, and can take a seat when a fighter leaves or disconnects.

- Move: A/D or ←/→
- Jump: W or ↑ (a jump dodges punches)
- Punch: J or Space
- Block: K or ↓ (blocked punches do 2 damage instead of 10)

## Run it

```bash
npm install
```

```bash
npx convex dev
```

```bash
npm run dev
```

`npx convex dev` pushes the Convex functions and saves the deployment URL to `.env.local`. Keep it running, and run `npm run dev` in a second terminal.

The menus, health bars and name tags are HTML drawn into the canvas with the [HTML-in-Canvas API](https://github.com/WICG/html-in-canvas), on by default in Chrome 157 and later. Other browsers show the same HTML on top of the canvas. Add `?fallback` to the URL to try that version in Chrome.
