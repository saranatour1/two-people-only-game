# two-people-only-game

A browser game for two people who share a flat and a cat or dog in a small German town. Play it at https://two-people-only.online.

## Run it

You need Node 24 and pnpm.

```sh
pnpm install
pnpm run dev
```

Open http://localhost:3000 in two browsers, one for each player. Without a Convex account, the backend runs on your machine.

`pnpm test` runs the tests.

## Put it online

Cloudflare builds every merge to `master` and puts it live. Its settings, under Settings > Build:

- Build command: `pnpm run build:cloudflare`
- Deploy command: `pnpm dlx wrangler@4.177.0 deploy`
- Secret: `CONVEX_DEPLOY_KEY`, for the live Convex deployment
- Builds of other branches: off, because they would replace the live backend

To deploy only the page by hand, run `VITE_CONVEX_URL=https://your-deployment.convex.cloud pnpm run deploy`. Without the right address, the live page can't reach its backend.

Set these on the Convex deployment, and never commit them:

- `RESEND_API_KEY` and `SENDER_EMAIL`: without both, the game sends no emails.
- `SITE_URL`: only if the game runs at another address, such as http://localhost:3000 with a cloud backend. Passkeys and email links need it.

## Licence

The code is under [Apache 2.0](LICENSE). Models, sounds and map data are in [CREDITS.md](CREDITS.md).
