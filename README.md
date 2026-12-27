# two-people-only-game

Two people, one cat or dog, one flat in a small German town. Walk around, order food, carry it to the bowl, and go broke finding out what it likes. The flat keeps running while nobody is online.

On a laptop, walk with WASD or the arrow keys, use things with E, put them down with Q. Hold Shift to run and C to crouch, jump with Space, dodge with F, and gesture with the number keys. G shows them all. H calls your pet, and T writes to your partner. P takes out your phone, which has the shop and the diary on it. You can also walk to the supermarket in town and shop there, or to the Spielmuseum and climb up to the top, or go bowling at Alle Neune. Sofa, chairs and bed can be used too, and walking away gets you up. Where E can do several things, it opens a list: pick with the arrow keys or W and S, then E. In town, drag to look around and open the map with M.

On a phone, held upright or sideways, a stick at the bottom left walks, and pulling it well past its ring runs. The big yellow button does what E does. Your partner's face opens the chat, or a yellow button invites one, and the paw calls your pet. The volume is at the top of the phone in the game. The button beside the face fills the screen, where the browser can: an iPhone only does that from its home screen. Without it, one swipe up beside the stick puts the browser's address bar away while the phone is sideways, see `swipes-bar-away` in `src/styles/app.css`. What only a phone gets is in `src/game/ui/touch-controls.tsx` and `src/game/ui/touch-hud.tsx`, and in classes that start with `touch:`. `sideways:` and `upright:` are for how it is held; never go by width for that, because a phone on its side is as wide as a small laptop. All of it goes by the main pointer being a finger, see `src/game/touch.ts`. Of the things at a spot, one with `leads` is what the yellow button does at once, and the rest is behind the dots beside it.

## Run it

```sh
pnpm install
pnpm run dev
```

`pnpm run dev` starts the Convex backend and the web app together, then opens on http://localhost:3000. Without a Convex account, the backend runs on your machine.

Open the page in two browsers. One player adopts a pet and copies the invite link, and the other opens it. Or both click “Find a flatmate”.

`pnpm test` runs the tests for the game's rules. It needs Node 22.18 or newer. `pnpm run lint` checks `convex/` with the [Convex rules for ESLint](https://docs.convex.dev/eslint).

## Put it online

The backend runs on Convex, and Cloudflare Workers serves the web app, which is a static page. Cloudflare builds every merge to `master` and puts both online. This is set there under Settings > Build:

- Build command: `pnpm run build:cloudflare`. It deploys the backend first and then builds the web app with its address. On `master` it then puts the web app online with `cloudflare/deploy.sh`. Last, `migrations:payMissed` pays what flats had earned before a milestone was new.
- Deploy command: `pnpm dlx wrangler@4.177.0 deploy`
- Build variable: `CONVEX_DEPLOY_KEY`, as a secret. It says which Convex deployment the game runs on.
- Builds of other branches: off. They would deploy to the live game as well, because the build command turns off the check that takes every branch but `main` for a preview.

The Node version comes from `.node-version` and the pnpm version from `package.json`.

Without the dashboard, this builds the page for a backend that is online already and puts it live. Wrangler asks you to sign in to Cloudflare the first time:

```sh
VITE_CONVEX_URL=https://your-deployment.convex.cloud pnpm run deploy
```

### Emails

Players can add an email, confirm it from a link, and then sign in with a link to that address. The links are sent by [Resend](https://resend.com). Until the first two of these are set on the Convex deployment, the game offers no email:

- `RESEND_API_KEY`: the key from Resend.
- `SENDER_EMAIL`: the address emails come from, on a domain you verified at Resend.
- `SITE_URL`: where the link in the email leads. Only needed when the game is not on https://two-people-only.online, such as `http://localhost:3000` while developing.

Set them with `npx convex env set RESEND_API_KEY`, which asks for the value, or in the Convex dashboard. Never commit them.

The rest of the setup is in `wrangler.jsonc`. `cloudflare/worker.ts` answers for everything that is not a file: the relay, invite links, the other pages, and files that are gone, which must be a 404 that nobody keeps, and `public/_headers` says what browsers may keep.

## How it works

- **Where the backend is.** `convex/model` has one file for each feature, and functions are written there. Public ones leave their file only inside one object, such as `walkiesApi`, and `convex/api` hands them on in files that do nothing else. Internal ones are exported directly, as `internal.model.walkies.returns`. The browser imports `api` from `~/lib/api`, and sign-in is `authApi` from there. `convex/lib` has helpers and no functions, and `convex/tests` the tests. Only what Convex reads from there belongs directly in `convex`. The other small files there answer to the names from before, for pages that were open during the deploy and for functions that were scheduled before it. `convex/tests/layout.test.ts` checks all this.
- **Seventeen tables:** `users`, `residents`, `looks`, `shifts`, `coordinates`, `backups`, `households`, `rooms`, `messages`, `activities`, `levels`, `items`, `notes`, `events`, `posts`, `votes` and `reports`, in `convex/schema.ts`. A player's row in `users` is their name. Everything else about them points at it with `userId`: `residents` says where they live, `looks` what they wear, `shifts` what they work at right now, and `coordinates` where they stand. What changes with their steps is in the tables below, in rows without a home, so a wave or a step never reloads the home: how fast they walk in `levels`, what they carry in `items` and their gesture in `activities`. What goes on in a home is in five tables, sorted by the shape of the data: `activities` says who does what and since when, `levels` holds everything that is a number, `items` which thing lies where and how many, `notes` lines of text, and `coordinates` where something stands. `online` is there while somebody plays, and `bedtime` from when they leave until they fall asleep. `backups` holds what somebody takes along when they move out, one row for each value, and is empty again once they live somewhere, see `convex/lib/backups.ts`. Go through `convex/lib/users.ts`, `convex/lib/coordinates.ts` and `convex/lib/online.ts` for all of that. None of it is in one row, because Convex runs every query again when a row it read changes, and a mutation too if that happens meanwhile. It is also why a check-in touches nothing else once somebody has arrived. Each flat has one room, which says what the neighbours see from outside: the address, the light and a box on the mat. So looking at the landing does not read whole flats, or run again for whatever happens in them. The address and the light are only in the room: read them with `getHousehold(ctx, householdId, 'room')` and change them with `patchRoom` in `convex/lib/rooms.ts`. A box on the mat is only there too. Who lives in a flat is only in `residents`: name it like a part, `getHousehold(ctx, householdId, 'residents')`, and the ids come in the order in which the players signed up. For the same reason, queries use `usersIn` and `requireResident`, which leave it out, and mutations use `residentsOf` and `requireHousehold`.
- **A home is made of parts.** `getHousehold(ctx, householdId, 'bath', 'care')` reads the home and the rows of the parts you name, and nothing else. `requireHousehold` and `requireHome` take the names the same way. Reading a part you did not name is a type error, and throws if it happens anyway. `patchHousehold` writes only the rows that changed. Use `getWholeHousehold` where nearly every part is needed. `convex/lib/rows` has one file for each part, which lists its facts. `convex/lib/parts` has another that turns the part into those facts and back. `convex/lib/parts/tables.ts` decides by name and type which table and column a fact goes to, so a new fact never needs a new column, and `tables.test.ts` fails when a table gets one. Every call loads all the code its file imports, so keep files that are called often, such as `convex/model/steps.ts`, free of big ones. A `kind` starts with its part, such as `bath.wash`, so one range of the index is one part. The test `roundTrip.test.ts` tries that with made-up values. Every query and mutation gets this from `convex/lib/functions.ts`, so never use `ctx.db` of a function that was made another way for a home.
- **Messages** belong to a room and to whoever wrote them: `roomId`, `userId` and `message`, in `convex/model/messages.ts`. The server works out both ids from the sign-in, so a browser never says whose message it is or where it goes. Somebody who moves in sees only what is written from then on, by when their row in `residents` was made, and somebody who moves out sees nothing any more. The messages go with their room when the last person leaves, and with their writer when an account is deleted. A message with `roomId` null is in the town chat, which everybody who plays can read. Only `sendToTown` writes those, and the private `send` refuses without a room, so nothing private ends up there. The town chat loads the newest 20 and older ones on request, only while it is on the screen, and stores the writer's `name` with each, because reading those players would run it again whenever one of them does something. Otherwise the browser follows `townLatest`, the time of the newest one, to mark the tab. The chat stays out of sight behind a small button until somebody clicks it or presses Enter or T, which opens the text field. That is always the one for your partner, if you have one, so nobody writes to the town by mistake. It has both chats as two tabs, in `src/game/features/messages/chat.tsx`, and the same two open large in `large.tsx`: R switches to the other chat, Enter sends and stays in the text field, Enter with nothing written in the small one goes back to walking, and Escape hides it at once. Otherwise it goes away by itself a few seconds after the last use or message. Unsent text stays with the chat it was written in. While somebody types, no key does anything in the game, so whatever listens for keys on `window` with `capture` has to ask `isTyping` first. Each browser remembers how far it has read.
- **Mutations remember.** Write them with `mutation` and `internalMutation` from `convex/lib/functions.ts`, not with the ones from `_generated/server`. Queries come from there too, and get each document once. Within one mutation they read a flat or a player once, although every rule asks for it again, and know what it holds after a patch. All patches of one flat or player are collected and written once at the end, or before a search of the same table and before another function of the game runs in between, because every patch reads the whole document again.
- **Types come from the tables.** Public functions check their `args` and leave what they return to TypeScript, so there is no second copy of a shape to keep up to date. Internal functions say what they return with `returns`. When a player must not get a whole row, name the fields with `select(row, ['_id', 'text'])` from `convex/lib/select.ts`. `convex/tests/select.test.ts` checks the rule.
- **One query for you and your flat.** `game.current` in `convex/model/game.ts` answers for the player, the flat and all features at once, so a change in the flat is one call for each player. A feature describes its part with `homeView`, is listed in `convex/model/home.ts`, and reads it with `useHome('sleep', ...)`.
- **A failed query never ends the game.** Take `useQuery` and `usePaginatedQuery` from `src/game/use-query.ts`, not from Convex. They keep the last answer when the server fails, where Convex throws and the crash screen replaces everything. `useNeededQuery` is for what the page is empty without, and throws only if there never was an answer.
- **The game opens from memory.** The browser keeps the last answer and shows it on the next visit until the server has answered, see `src/game/use-current.ts`. Until then the page is `inert`, and features, check-ins and keys wait for `isLive`, so nobody acts on old money or food. Signing out or a new version forgets it. What a click changes for certain shows before the server answers, with `showAtOnce` in the same file, but never money, food or luck.
- **Everyone chooses who they are** before they do anything else: one of 17 people, a hairstyle, colors, clothes, height, build and glasses. The wardrobe changes all of it later. The options are in `convex/lib/look.ts`. They are drawn in code, in `src/game/world/blob`: `shape.ts` has their body and block head, `limbs.ts` arms, legs and shoes, `coat.ts` the big tops, `hair.ts` the hairstyles, `tops.ts` what else is on a head, `draw.ts` their colors and clothes, `faces.ts` their moods and `toon.ts` the flat shading and the outline. `figure.ts` puts all of it on the skeleton in `src/assets/models/rig.glb`. To add somebody, add them to `look.ts`, `tops.ts` and `draw.ts`, with a picture in `src/assets/blobs`. Pets are not drawn that way.
- **The first minutes** go like this: the pet sits beside the sign-up card, also the one from an invite. You choose who you are and walk to the carrier. After adopting, a card asks for the second person, and once both live there another one says what the evening is about. Both cards are in `src/game/ui/welcome.tsx`. Each shows once for a flat in each browser, and never after the pet has picked its first lap. Until then, three paws above the next step count its wishes, and a yellow ring in the flat shows where that step is. The steps come from `src/game/goals.ts`, and one with `at` names the spot to go to. The ring goes away once you stand there, and an arrow at the edge of the screen points to it while it is out of sight.
- **1,000 new accounts a day** at most, counted from midnight UTC with Convex's Rate Limiter component. Signing in to an account you have is never counted. The number is `signUp` in `convex/model/users.ts`.
- **Passkeys** come on top of a username and password. Players add and remove them under Leave, then Passkeys, each time with their password, and then use “Sign in with a passkey” on the sign-in card. They belong to the domain of the page: `localhost` when the backend runs on your machine, and `two-people-only.online` otherwise. If you play on another address, put it in the environment variable `SITE_URL` of the Convex deployment, for example `http://localhost:3000` for a development deployment in the cloud. Passkeys made on one domain never work on another. New accounts still need a password, because deleting the account asks for it. Convex Auth 2.1 only adds a passkey for somebody who already has one, so `convex/model/passkeys.ts` starts that with the password instead.
- **Deleting an account** is under Leave on the phone, and at the door for somebody without a flat. It asks for the password, moves them out as usual, and deletes their sign-in at once. Then `forget` in `convex/model/account.ts` puts “Someone” where their name was in the diaries of the flats they lived in, and deletes their messages and what they wrote on the forum. A line that a flat stores belongs in a field called `text`, or their name stays in it. Convex Auth 2.1 cannot delete a password, so a random one replaces it.
- **An email is optional** and sits on the phone under Email. Usernames stay. A card asks for it once after signing in, but not on a visit that already shows one of the cards of the first minutes. Adding an email asks for the password, like a passkey does. Closing the card sets `skippedEmail` in `users`, so it never comes back on any computer. The link works for an hour, and only in the browser that asked for it. The confirmed address is in Convex Auth's email component and not in `users`, and is deleted with the account. `convex/crons.ts` deletes the sent emails after a week. See `convex/model/email.ts` and `src/game/features/email`.
- **Signing in with an email link** works for whoever confirmed an email in the game. It is Convex Auth’s magic link, set up in `convex/auth.ts`, with the form in `src/game/ui/email-sign-in.tsx` and the page the link opens in `src/game/features/email/sign-in.tsx`. A link works once, for 10 minutes, and only in the browser that asked for it. It never makes an account: `refuseUser` in `convex/model/users.ts` says no, because adding a passkey and deleting the account both ask for a password. The form doesn’t tell whether an address has an account, and `sendSignInLink` in `convex/model/email.ts` sends nothing to one that nobody confirmed, so nobody can use the game to email strangers.
- **Names that are ads can be swapped.** This is paused: names stay as they were typed until `SWAPS_ADS` in `convex/lib/names.ts` is `true`. The sign-up card recommends a pseudonym either way. While the swap is on, the card says so too. When somebody moves in for the first time and their username is a link or a handle, the flat calls them something silly instead, and a card tells them. They still sign in with the username. Names of new pets work the same way. What counts as an ad is `isAd` in `convex/lib/names.ts`, which rather misses one than takes a normal name away. `npx convex run --prod migrations:countSwappedNames` counts the players who still have a silly name and changes nothing. `withEmail` is how many of their usernames look like an email address, which others will see afterwards. `migrations:restoreUsernames` gives them their usernames back. Old diary lines and town messages keep the silly name, and so do pets.
- **Exactly two people** live in a flat, and only an invite or “Find a flatmate” gets you in. An invite works for 24 hours, see `JOIN_CODE_LASTS_MS` in `convex/lib/joinCode.ts`. `expireCode` in `convex/model/households.ts` then marks it as over, so that a page with the old link hears of it and no longer learns who lives there. Whoever lives alone can make a new one at any time, which ends the old one, and it also changes when someone moves out. A flat disappears when the last person leaves. See `convex/lib/residents.ts`.
- **Invite links** look like `/join/abcd-efgh`, and the page turns them into `/?join=`, which older links have. When a chat app fetches one for its preview, `cloudflare/invite-preview.ts` puts in who is waiting, with the same words as the sign-in card, from `src/game/invite.ts`. The picture is the pet's own from `public/invites`, named after its look, so a new look in `convex/lib/petLooks.ts` needs one there too. Without an answer from Convex the preview is the one of the home page.
- **“Find a flatmate”** is for players without a flat. As soon as two of them look at the same time, `search` in `convex/model/flatmates.ts` moves both into a new flat with a random pet. Nobody is matched without looking. Whoever has waited longest goes first. Waiting is a `flatmateSearch` row in `activities`, without a home. The page renews it every 30 seconds and deletes it when it closes, and it counts for 90 seconds, so a crashed browser is not matched for long. A tab that has been in the background for five minutes stops looking until somebody comes back to it. When somebody moves out, both get a `formerFlatmate` row with the other’s id in `name`, and the game never matches those two again. An invite still works for them.
- **Walking is live.** A browser says where you are, which way you go and how fast, and your partner's browser walks you on from there. So it only sends something when you turn, stop, start or do something, and every 3.5 seconds on a long way. Your partner sees you as you were a moment ago, which is as long as the news takes plus 0.05 seconds. Every step is a call to the server and one more for whoever watches, so it says less to other players nearby, even less to a partner who is somewhere else and to players who only see you on the map, and nothing about the way while nobody else plays. When Convex fails or comes late, the relay takes over, see below. What decides is `WHO_HAS_TO_KNOW` in `src/game/steps.ts`, for cars and neighbours too. All of it is one row in `coordinates`, which the rules go by as well. Before anything else you do, the server hears exactly where you are, see `src/game/client.ts`. A page says that it is still there every eight minutes, and says goodbye when it is closed: then you count as gone a minute later, or ten minutes later if the computer crashed. A tab that has been in the background for five minutes counts as gone too. See `src/game/use-here.ts`, `convex/model/presence.ts`, `convex/model/steps.ts`, `src/game/use-presence.ts` and `src/game/use-partner-spot.ts`. Rules that ask where your partner is take the place of that moment, so that they never have to run again because somebody took a step.
- **Moves** are in `src/game/features/moves`: `movement.ts` decides where a body goes, `animate.ts` mixes the animations, and `moves.ts` lists every move. To add one, put its animation in `src/assets/models/moves.glb` and a line in `moves.ts`. The partner is told the move's name along with where you are. A move with `kneels` goes down on both knees, and `reaches` says what the right hand does there. What arms and head do on top of an animation, such as holding a phone, is in `poses.ts`. `gait.ts` says where feet and body are in every step of a run, and `legs.ts` puts the legs there.
- **Looking at the pet**: `attention.ts` in `src/game/world` says when people look at it and what their face shows. `person.tsx` turns their head there, `figure.ts` moves the eyes within the drawn face, and `hand.head` is where the pet's head is. Everybody breathes, unless the browser asks for less motion.
- **Seats** are listed in `src/game/world/seats.ts`. Whoever stands on one is sitting or lying there, so nothing more is sent. An offline partner lies in bed.
- **Everybody who plays** is on the town map, with their face, name and place: `convex/model/town.ts` answers and `src/game/use-players.ts` puts it together. Pressing somebody who is out in town takes you to them. In the streets you see the eight nearest within 150 metres, from every building, see `src/game/nearby.ts`. A flat shows only as “At home”, never what goes on in it. `rooms.by_lit` finds the homes where somebody plays, at most 100. The three queries run only while you are in town or look at the map, and `indoors` only on the map, because each runs again when somebody they read takes a step.
- **Neighbours** are other pairs in the same building. They see a door, a light and a doormat, and each other on the stairs, with the name on their door and never their own. What happens inside a flat stays there, unless somebody lets them in, see Visits. See `convex/model/neighbours.ts`.
- **Loading screens are drawings of your own pet**, in `src/game/loading.tsx` and `on-the-way.tsx`, and move in `src/styles/loading.css`. The first one is part of the page, so it shows before the game has loaded and must not import anything big. A new coat needs its colors in `src/game/pet-drawn.ts`. Waits under 0.3 seconds show nothing, except at the start. Short ones inside a screen use the paw prints in `src/game/ui/paws.tsx`. The prints under the drawing show how many files have arrived, see `src/game/progress.ts`, and the lines below them are in `loading.tsx`, always six to a list. At home the drawing stays until the furniture is there, but no more than four seconds after the flat could show without it.
- **Sheets load after the game does.** Import a sheet of a feature with `onDemand` from `src/game/ui/on-demand.tsx`, or its code is part of what everybody downloads at the start. Five seconds after you are home, the code of all of them is fetched, so the first opening is as quick as the next. One you open before that loads right then. React and three.js are files of their own, see `vite.config.ts`, so browsers keep them when only the game changes. For the same reason, never put the time or a build number into the code.
- **The town stays once you have been out**, hidden and not drawn, because building it takes the longest of all. Whatever moves in it leaves with you, see `hidden` in `src/game/outdoors/outdoors.tsx`.
- **Everything on the screen looks like one game.** The colors, outlines and the `press` class for buttons that go down are in `src/styles/app.css`. Yellow is what to press next. `shadow-sm` to `shadow-2xl` draw an ink outline, so they need a gap around them. `src/game/ui/face.tsx` draws the portraits of the players. What you choose from has flat hollows from `src/styles/hollow.css`, and `<Ball>` in `src/game/ui/ball.tsx` rolls to the chosen one; how it rolls is in `roll.ts`. Anything in rows, such as the phone and the shop, goes in `<Tiles>` from `src/game/ui/tiles.ts`, so that the arrow keys go from one to the next. That and the sliders are built with [UI SDK](https://ui-sdk.dev), and the buttons, tabs and text fields with Base UI. An outline means a card or something to press; what only shows something has none, such as a `<Bar>` or an icon in a row. Answers to pick from are `<Option>`s. Whatever scrolls gets the scrollbar from `src/styles/scrollbar.css` by itself. The rules for keeping screens free of clutter are in `.claude/skills/deslop-ui/SKILL.md`.
- **The flat is furnished with scanned models and materials** from `src/assets/models`, `src/assets/textures` and `src/assets/light`, loaded by `src/game/world/real.tsx`. The walls and floors load first and show before the furniture is there. `baked.tsx` joins the furniture so it draws quickly, with floors and walls last because the furniture hides much of them, and `finish.tsx` adds soft contact shadows and turns them off on a slow computer. Sources and licences are in [CREDITS.md](CREDITS.md).
- **Only what changed is worked out again.** The game goes over everything once a second and with every piece of news, so the flat, the town and the scenes of features sit in `<Steady>` from `src/game/steady.tsx`. It leaves alone whatever got the same props as last time, compared by content with `isAlike`, and functions by whether they are the same one. So a scene must not read the clock, or anything else that changes on its own, while it renders. Take it as a prop or a hook, or read it in `useFrame`. The home of the player comes from one place, `src/game/current-provider.tsx`.
- **Pictures are only drawn when something moves.** `Pace` in `src/game/world/frames.tsx` measures how fast the fastest thing in a scene is, see `speed.ts`, and draws as many pictures as that needs: 60 a second for a step, 12 while people only breathe. A key or a click wakes it at once. What moves inside a shader, such as snow on a window, moves no mesh, so its scene needs a `most`.
- **Pictures are compressed while they load**, on the graphics card, so they take a quarter of the memory. Load them with `PictureLoader` from `src/game/world/pictures.ts`, not with the loader of three.js. It keeps only red and green of a file that ends in `-normal` or `-arm`. Where there is no graphics card, or an old one, they stay as they are. See `src/game/world/compress.ts`.
- **`?stats` in the address** shows what drawing costs on this computer: pictures a second, draw calls, triangles, memory and the graphics chip, with a button to copy it all. See `src/game/world/readout.ts`.
- **Pets come in many looks**, listed in `convex/lib/petLooks.ts`. A look is a coat from `src/assets/coats` on a body from `src/assets/models`, with its picture in `src/assets/looks`. A new coat needs one line there. A new body also needs its size and steps in `src/game/world/pet-body.tsx`, a model with the movements `Idle`, `Walk`, `Sit` and `Eat`, and the places of its eyes and nose in `src/game/world/pet-face.ts`. For fur it needs a second mesh with a material called `Fur`, see `growFur` in `src/game/world/fur.ts`. Only the pet you look at is downloaded, about 1 to 2 MB.
- **The town is Soltau**, about 8 MB, loaded the first time you go out. `src/assets/soltau` holds open map data: every house outline, road, stream and tree in the area. `src/game/outdoors` builds the houses, streets and landmarks from it while the game runs. `houses.ts` decides what each house looks like, `facade.ts` and `roof.ts` build it, and `materials.ts` holds the weather on the walls and the rooms behind the windows, which are drawn on the glass and not built. Houses get about one window for each flat, `FLAT` metres apart. Shops have made-up names; the supermarket's sign is `SUPERMARKET` in `places.ts`.
- **The map is flat**, so opening it from home does not load the town. `src/assets/map` holds pictures of the game's own town and of Heide Park, all seen from the same side: under snow, with bare trees and in leaf, each by day and by night. `src/game/map/paint.ts` mixes day and night by the hour. The pictures come in three sizes, cut into squares, and only the squares you look at are downloaded. `onPicture` in `view.ts` says where a place is in the picture. Names and faces are HTML that is drawn into the canvas where the browser can do that (`drawElementImage`), and lie on top of it elsewhere. `streets.webp` says how easy it is to walk at each spot, for the red line that shows the way. Take new pictures when houses, streets or the park change.
- **The relay** is the spare way for steps, for when Convex fails. It is a Durable Object on Cloudflare, one for each flat, in `cloudflare/together.ts`, and passes steps from one browser to the other without the database. Everything else in the game still needs Convex. `src/game/delivery.ts` decides: Convex counts as late when a step waits more than a second for its answer or reaches the partner more than half a second later than usual, when a step fails, or when the connection has been gone for a second. If that happens to either of you, both send their steps over the relay, and Convex only hears about a walk every two seconds and where it ends. Three steps in a row on time bring Convex back. Both browsers stay connected to the relay while you both play, because `join` asks Convex where somebody lives, and it could not do that once Convex is gone. The object sleeps through that, and Cloudflare does not charge for the time. That proof lasts half an hour, and the page renews it every 20 minutes while Convex is fine, so in a long outage the relay ends 10 to 30 minutes after it began. With `?stats` in the address, the game shows which way the steps go. While developing there is no relay, unless `VITE_RELAY_URL` says where one runs, such as `ws://localhost:8787/spare` for `wrangler dev` with `--var CONVEX_URL:http://127.0.0.1:3210`.
- **An hour in the game takes five minutes**, so a day takes two hours. Work, hunger, tiredness and whatever happens once a day are measured in `GAME_HOUR` from `convex/lib/clock.ts`. Hunger, tiredness and affection wait while nobody in the flat is playing, see `convex/model/clock.ts`; shifts go on. What people do with their hands, such as a hug or a ringing phone, is in real time.
- **Opening hours** are in `HOURS` in `convex/lib/hours.ts`, in the hours of the game. On Sundays, one game day in seven, everything in there is shut all day. `closedNow` says why nobody gets in, for the label at the door and the server's refusal, which is `requireOpen`, and `opensAgain` says it on the map. A new shop needs a line in `HOURS` and those three. Every job keeps the hours of a place in there, see `WORKPLACES`, so nobody goes to work at night or on a Sunday. Who has started finishes the shift and is paid. What stays open is what a flat cannot do without: orders on the phone, and the doctor. So does everything outdoors, and the station. The night watch starts between 18:00 and midnight. Whoever is in the supermarket at closing time can still pay, and whoever has a number in an office still gets their turn.
- **The box stays.** An open box on the rug is `households.floorBox` and not part of the pet, so it stands there until somebody throws it away, which only works while the pet is out of it. Then it is a flattened box in their hands, for the kitchen bin or straight for Papier downstairs, and never a new box again. A cat leaves it for food, its favourite toy, a walk or, once the box is 20 minutes old, a lap, and comes back. A dog sits in it for two minutes and then only now and then. The times are in `convex/lib/box.ts`.
- **Files are kept by the browser.** Models, textures, sounds and pictures are in `src/assets`, and the code gets their address from `asset('/models/cat.glb')`. The build puts a hash of the contents in every name, so a second visit asks the server for the page alone, and a new version only downloads what changed. Never put them in `public`: those are asked for on every visit.
- **Needs are calculated.** The house stores a level and a time, and `needLevel` in `convex/lib/catalog.ts` works out the value now. Idle houses run nothing.
- **One order is one box.** The shop on the phone and the computer collects up to `MAX_BASKET` things and sends them to `house.order` together. They are one row each in `households.deliveries`, all with the same id, and `boxesOf` puts them back together. So the courier comes once, and a box he takes to the post office waits there with everything in it.
- **Moments are scheduled.** Deliveries, shift ends and hunger alarms are each one scheduled function in `convex/model/house.ts`. So is the next event, in `convex/model/events.ts`, for as long as somebody is playing.
- **Jobs in town** are `SHIFTS` in `convex/lib/catalog.ts`. To add one, give it a line there and a place in `JOBS` in `src/game/outdoors/places.ts`. When a shift ends, you stand there and go on through town from there.
- **Tastes stay secret.** The server decides what the pet likes and never sends unlearned tastes to the browser.
- **Rankings** use the Convex Aggregate component, and **worldwide totals** use Sharded Counter, both in `convex/model/stats.ts`.

Prices, pay and timings are all in `convex/lib/catalog.ts`.

## Features

Everything beyond the basics is a feature with a folder of its own in `src/game/features`. Its `index.ts` exports a `Feature`, and `src/game/features/index.ts` lists them all, the most pressing first. A feature never edits the game itself. It has one React hook, `use`, which gets the game and returns what to add right now:

```tsx
export const care: Feature = {
  use: (game) => {
    if (!game) return null
    return {
      spots: [
        petSpot(game.house.petName, {
          id: 'lap',
          label: 'Take on your lap',
          run: () => game.sit('sofa'),
        }),
      ],
    }
  },
}
```

- **`spots`**: things to press E on. Spots with the same `group` offer their actions together, so a feature adds to the bed, the sofa or the front door by spreading one of `FIXED` in `levels.ts`, and to the pet with `petSpot`.
- **`scenes`** and **`blocks`**: 3D objects for the flat, the stairs, the town or the cell, and where nobody can walk because of them. A `tall` block keeps the camera in town out too. Load scenes with `lazy`. `PetBody` and `Person` draw more pets and people.
- **`lookout`**: you see the town from inside the flat, with this on top. A scene of the same feature in the town holds the camera, and `lookFrom` in `outdoors/viewer.ts` tells everyone where you look from.
- **`pins`**: places on the town map, in its list and in the picture. `detail` says in a word or two what waits there, a `strong` one comes first, and the name of one that `stays` waits at the edge of the picture, with an arrow, while the place is outside.
- **`apps`**: pictures on the phone, the computer or both. `group` says where on the phone, and `count` how many new things wait in it.
- **`icon`**: a line in the to-do list under the pet, while there is something to do. `detail` says what the next step is, or where. Four show at most, urgent ones first.
- **`mood`**: what your partner feels about you, in red under their name.
- **`inHand`**: what the bar at the bottom says about something you hold, or have in your bag. Things that always say the same have it in `items` instead.
- **`panel`**: a choice at the bottom, in place of that bar.
- **`work`**: how far something slow has come, in place of the yellow button on a phone. It has a Stop button, and holds the stick still so that a thumb cannot end it.
- **`call`**: something that cannot wait, above the phone.
- **`sheet`**: a dialog. Nobody walks while it shows, and only the first feature's shows.
- **`notice`**: one short line at the top.
- **`alone`**: only this feature's spots count for now, because you sit in the car.
- **`beckon`**: calls the pet, with H or the button beside the map.
- **`onPhone`**: answers the phone instead of opening it, while it rings.

A feature can also have `items` to carry and `seats` to sit on, which both browsers need to know. Give an item a `name` and a `hint` about what to do with it. `feature.ts` describes all of it, and what the hook gets to work with.

### Air

Lüften and the heating, at the window in the living room.

- **The armchair** stands in front of the window. Either player can push it out of the way and back. Both of its places are in `places.ts`, with a seat for each.
- **The window** can be tilted, and opened wide once the armchair is gone. The rest of the flat's windows stay shut. `world/window.tsx` has the parts for both kinds.
- **Looking out** shows the real street from the first floor, with whoever is there: the townspeople, your partner, and the neighbour in her window. With the window open you can lean out and look along the wall. From the street your partner sees you standing there, and you can wave to each other. `facade.tsx` draws the window from both sides, and `gaze.ts` says how far you can look.
- **The heating** has the numbers of a real thermostat. If you turn it to something else than your partner did, they hear about it, and so does the diary.
- **How warm and how fresh** it is follows from the last change and the time since, so nothing runs for it. Steamed-up glass means that nobody has aired for a while, and in a cold flat you see your breath. Airing stale air with the heating off is good for both players' health. With the heating on, it costs a few euros. All numbers are in `convex/lib/air.ts`.

### Anger

Getting angry at your partner, acting it out and making up.

- **Parked** features are switched off but not deleted. Right now nothing is parked. To park a feature, put its name in `convex/lib/parked.ts`, and what it leaves behind in `src/game/features/park.ts`. A feature that is off but still owes you something returns `pending` from its hook, and stays until that is done.
- **Arrivals** are what a flat does not have on its first evening. Each time the pet has picked a lap, one more is there from then on: the offices with benefits and the tax return, döner, the Tiergarten, trouble, favours, Grandma's car, the police, dying together, and getting married. The order and the texts are in `convex/lib/arrivals.ts`. The card about the pick says what is new, the map marks it, and it is the next step until somebody has tried it. Anything a flat has already used is there, whatever the evening. A feature that waits shows its houses and nothing to press. Favours, dying and the police are parts of features that are always there, and look at `house.arrived` themselves.
- **Grudges** come from what a partner really did, such as serving food the pet refuses. Any feature can add one with `annoyPartner` in `convex/model/anger.ts`. The kinds, and how angry each one makes, are in `convex/lib/anger.ts`. Anger cools down by itself.
- **The favourite** is what the game is about. The pet makes three wishes, which show over its head, and remembers who did what for it. After that it waits for both of you on the sofa and picks a lap. Any feature can add to its memory with `remember` in `convex/model/favourite.ts`. What each deed is worth, and how fickle the pet is, is in `convex/lib/favourite.ts`. More wishes do not always win, and `whyText` says why. The next step on the screen comes from `src/game/goals.ts`.
- **Scenes**, such as a slammed door or a hug, are stored once in the flat, and both browsers act them out when they arrive. They are in `scene.tsx`.
- **Plays** replay a grudge on a stage. `plays.ts` says who walks where and says what, one play for each kind of grudge.
- **Making up** takes a hug that both want, an accepted apology or a gift.

### Bath

Washing the pet in the tub beside the kitchen, whether it likes that or not.

- **Four steps**: wet, soap, rinse, dry, each with its own tool. Move the mouse over the pet, or use the buttons. Your partner can wash along from the other end of the tub. The server only knows how wet and how foamy the pet is in all. Where on it that is, `world/soak.ts` keeps in each browser: a small map of the coat that every hand paints on, so the shower wets what is under it and rinses that first. `world/coat.ts` darkens wet fur and draws it together in strands. The lather is a second skin over the coat, from `world/suds.ts`, and leaves the face free. A rinsed pet shakes itself.
- **Water** is in `features/bath/water.tsx`. Every drop, step and jump calls `ripple`, and the rings are drawn in its shader. The drops in `scene.tsx` end where they hit the coat, the water or the floor. The towel in `towel.tsx` measures the back it lies on, and the coat makes itself small under it, so nothing comes through.
- **Fear** goes up with every splash and down with every stroke. Most cats hate water and most dogs do not, but only the server knows how much yours does. It ducks, trembles and cries, and puts its paws up on the edge, before it has had enough.
- **Then it leaves**: out of the tub, around the whole flat, crying, for 13 seconds. The server stores when that began and a random number, and `run.ts` works out the same way through the flat from them in both browsers. After that it lies low in a corner, and somebody has to carry it back. The longer you wait, the calmer it is.
- **Claws**: it can scratch whoever washes it, whoever is in its way and whoever picks it up too soon. The first scratch hurts and warns. Another one within ten minutes can kill, see Death. The pet is always fine.
- **All chances and numbers** are in `convex/lib/bath.ts`.

### Benefits

Money from the state, under Benefits on the phone or the computer: Wohngeld, with its real condition made simple.

- **Applying** takes a few minutes. The office sometimes refuses for a silly reason. An objection always works.
- **Money** arrives once a day in the game and waits until somebody collects it, three days at most. Nothing runs for it: `daysDue` in `convex/lib/benefits.ts` works it out from the time. The amount, the condition and the chances are in the same file.

### Bowling

Alle Neune, the bowling hall under the purple sign, a short walk from the Spielmuseum. Pay at the counter, take a ball at the lane, and play five frames of ten-pin bowling, alone or taking turns with your partner. A and D step aside, the first E keeps the direction and the second one the strength.

- **A throw** is three numbers: where you stand, where you aim and how hard you throw. `rollOut` in `convex/lib/bowling.ts` works out which pins fall. The server decides with it, and `replay.ts` shows the same roll in both browsers. So nothing in there may be random, and it only adds, multiplies, divides and takes square roots, which give the same result everywhere.
- **The score** is that of real bowling, with five frames instead of ten. The last throw counts on the sheet once the pins have stopped, so nobody reads the end before they see it.
- **The game** waits while you are away. A new one starts at the counter when the old one is over, or when somebody else is there than before. How many games each of you has won, and the best result, are kept.

### Calendar

The calendar on the wall above the phone. It shows today from across the room, and E opens it.

- **Days** are those of the game, from `gameDate` in `convex/lib/hours.ts`, for this month and the next. The year is never shown, because the short days have taken it far from ours.
- **What is on a day** comes from the features that know: Sundays, Friday beer, the last day for a tax return or a bill, and Wohngeld. To add something, give it to `notesFrom` in `days.ts`.
- **The ball** lies on the day you look at. Click on another one and it rolls there, or pick it up and throw it. How it moves is in `ball.ts`, which knows nothing about the page, and `paint.ts` draws it. Nothing runs while it lies still, and it does not roll for whoever wants less motion.
- **The grid** with its keys and labels is the Calendar of [UI SDK](https://ui-sdk.dev), which brings no styles. Everything around it is `Sheet` and the colors of the game.

### Care

Stroking the pet, having it on your lap and calling in sick because of it.

- **Stroking** brings the camera close. Move the mouse over the pet, or use the buttons. You kneel down beside it and hold out your hand for it to smell. Then your hand follows the fur, which gives way under it, and the pet leans into it, lifts its tail or pulls away. `skin.ts` in `src/game/world` finds the fur under the mouse, and `touches` in `touch.ts` is where both players' hands are. Every pet loves one place and hates another, which only the server knows. Too much of it, and it leaves: its ears and tail warn you first. While a hand is there, `care.held` keeps the pet in one place for both of you.
- **Calling it** with H: "pspsps" for a cat, a whistle for a dog. It stops, turns its head and ears to you, and sets off about a second later. It comes to where you stood still last, for half a minute. It only stays where it is on a lap, under your partner's hand or when it wants to be left alone, and the game says so. When you both call within eight seconds, it chooses, and likes whoever it picked last a little better. One call is one mutation, `care.beckon`, and both browsers work out the rest from it in `come.ts`. The "pspsps" is a recording of a real person, and the whistle is made in `src/game/sounds/calls.ts`.
- **Feeding and playing** bring you to your knees too, beside the bowl or on the rug, for a few seconds. See `helping.ts`.
- **Your lap** is where a content pet comes when you sit still on the sofa or in a chair. Big dogs lie across the sofa with their front on you. Getting up offends it. `lap.ts` says where they lie and where your hands go, and `Lie` in `pet-body.tsx` folds their legs.
- **The boss** calls now and then, and remembers your excuses. A pet that really is on your lap is almost always believed. Chances, pay and trust are in `convex/lib/care.ts`.
- **Getting about**: `src/game/world/path.ts` finds the way round the furniture, and `pet-places.ts` lists where a pet goes. A test checks that even the biggest dog reaches them all.

### Closet

The closet beside the bed. Open it, and wear what hangs in it.

- **Everything in it is an outfit** from `convex/lib/look.ts`, drawn by `clothes.ts` in `src/game/world/blob` without a blob inside. A new outfit hangs there by itself. What you wear is missing from its hanger, and a click on the empty hanger takes it off.
- **A click puts it on**, for your partner to see as well. Clothes keep the colors you gave them until you reload the page.
- **The doors** open while somebody stands there in the pose `dress`, which is all that the partner's browser is told. They are in `src/game/world/closet.tsx`, and `places.ts` says where you stand.

### Death

Getting ill, collapsing, and dying together if nobody calls an ambulance in time. When one dies, both do, for ten minutes.

- **Four ways to die**, each with a warning first: grandma's potato salad on the kitchen counter once it is old, a coin between the rails at the station while the light is red, going on without sleep long after the energy is gone, and the claws of a pet that did not want a bath. Any other loss of all health, through `hurt` in `convex/lib/players.ts`, ends the same way.
- **Not at once.** All but the train call `sink` in `convex/model/death.ts`: first they feel it for 12 to 25 seconds, then their legs give in, and 75 seconds later it is too late (15 if no partner is around). The times are in `convex/lib/death.ts`. If nobody at all is online by then, the neighbours call.
- **Calling 112** works for yourself while you still stand, and for your partner from anywhere, also from work. The ambulance takes 12 seconds. Then nobody dies: only the ill one is gone, for three minutes in hospital.
- **You see it coming.** Below half health, and after the warnings about sleep, a body goes pale, bends over, holds its belly or nods off, and walks slowly. `illness` says how much, `ill.ts` tells it to every frame, `aches.ts` has the movements and `fall.ts` the collapse. A partner beside them can look after them every five minutes, which heals 20.
- **Too tired** is the one that needs no ambulance: whoever is in bed before their legs give in just sleeps.
- **The salad** is fresh for 20 minutes, smells until it is 90 minutes old, and is alive after that. Fresh salad heals. Eaten or thrown away, it is back after 15 minutes.
- **Trains** run every 45 seconds by the server's clock. `signal` in `convex/lib/death.ts` says when the light is red, and `railway.ts` where the train is.
- **The train is what kills**, not the light. Pressing E on red only warns. The player's own browser calls `meetTrain` when the train reaches them: the first time they jump aside, and within the next ten minutes they die. No warning counts before there was time to read it.
- **Meanwhile** grandma has the pet and its needs wait. A partner at work is still paid. Whoever was away sees the scene when they are back.
- **Coming back** happens in a hospital bed, drawn by `ward.tsx`. It costs €10 each, once a day in the game at most, and always leaves enough for pet food. Both are healthy and rested.
- **Health and the number of deaths** move along to the next flat, so moving out heals nobody.
- **To add a way to die**, add a cause and its diary line in `convex/lib/death.ts`, a scene in `scenes.ts`, its lines in `emergency.tsx`, and call `sink` in `convex/model/death.ts` after a warning.

### Döner

Three döner shops in town. You order at the counter, watch it being carved, and eat standing up.

- **The shops** are Drehmoment, Spieß & Töchter and Gleis Döner at the station. Their names, hosts and places are in `SHOPS` in `convex/lib/doner.ts`. The names and the people are made up.
- **The order** is a bread, a filling, sauces and onions, plus the one extra that each shop has. The host has an opinion about most of it, from `remark`.
- **Eating** gives energy and health, and less of both once the döner is cold after ten minutes. Then you are full for 20 minutes. It works at the tables, or on the sofa at home, which leaves foil for the trash.
- **Together** is better: eat within 90 seconds and close to each other, and you both get a little less angry. If only one of you had garlic, the game mentions it. You can also hand your döner to your partner.
- **The stamp card** belongs to the flat and counts in all three shops. A full one, ten stamps, makes the next döner free.
- **To add a shop**, add it to `SHOPS` with its place on a wall, and its colors and host to `STYLES` in `src/game/features/doner/scene.tsx`.

### Drinks

Beer, wine and schnapps, and what they do to the way you walk.

- **Two ways to buy.** The supermarket sells beer and wine from the crates by the back wall, and they land in the fridge. The pub "Zum schiefen Eck", in the street next to the house, pours one glass at a time at the counter.
- **To drink at home**, take a bottle out of the fridge and press E, standing or on a seat. The empty beer bottle goes into your own bag for the machine, see Sleep, even when the bag is full. There is no Pfand on wine, so that bottle is Altglas. `EMPTY_OF` says which is which.
- **How drunk somebody is** comes from what they had and when, stored on the household and computed in `convex/lib/drinks.ts`. Nothing runs in the background. Two and a half minutes wear off one beer, and wine or schnapps count twice.
- **Slow and wobbly**: `sway.ts` has every number. Your own browser slows you down and leads you off your way in `step` of `walker.ts`. Both browsers draw the sway of the body, from the same stored drinks.
- **Reduced motion** keeps you slow, without any swaying, tilting or straying.
- **Too much**: from four beers on, neither the pub nor the bottle gives you more until some of it has worn off.
- **No driving**: whoever has had a drink cannot take the wheel until almost all of it has worn off.

### Driving

Grandma's old convertible, which belongs to the flat. One of you drives it through town, and the other rides along.

- **The car** starts in the car park by the Böhme and stays wherever you leave it, as `driving` on the household. The map shows where that is. It is solid to walk into, and so are the parked cars to it.
- **How it drives** is in `drive.ts`: 50 km/h on asphalt and hardly more than a run beside it, which `roads.ts` reads off the picture that the ground is drawn from. It brakes by itself for your partner, the neighbours and the townspeople, so nobody gets hurt.
- **Only the driver's browser** works out where the car goes. Everybody else hears about it with the driver's own steps, and `seen.ts` makes a smooth ride out of that.
- **The pet** does not come along. Bring it home before you get in.
- **The lights** come on by themselves at dusk, while somebody drives, from `lights.tsx`.
- **Neighbours** drive a green one, which you only see while somebody sits in it.
- **To add something else that drives**, give `board` in `world/walker.ts` a `Ride`, and add where it stands to `loose` in `outdoors/obstacles.ts` to make it solid.

### Family

Marrying and tax classes, under Family on the phone.

- **Questions** always need a yes from the partner: marrying, other tax classes and separating. One is open at a time, and saying no has no consequences.
- **Marrying** is for love or for the tax class, so two friends can do it as well. After the yes, both stand at the Standesamt in town and say it within a minute of each other. Moving out ends the marriage.
- **Tax classes** change what a shift pays. Everybody starts in I, married players are both in IV, and they can agree on III and V. All jobs, those of the Agentur für Arbeit too, go through `wages` in `convex/lib/family.ts`, and `usePay` shows the same number on the screen.

### Fishing

Four places on the Böhme with room for two each: near home, in the meadow, by the road and at the bend. A fifth one is the pond in the Tiergarten, where fishing is forbidden. Hold to swing the rod, let go to cast, press when the float goes under, then reel in and let go whenever it pulls.

- **Everything about a line** is in `line.ts`: how long a bite takes, how fast a line wears out and when it snaps. It knows nothing about the screen, so tests can fish with it.
- **What bites** follows from the cast alone, in `biting` in `convex/lib/fishing.ts`. The browser knows it at once and the server comes to the same answer, so a fish costs one call, and one that got away costs none.
- **Season and weather** come from `convex/lib/weather.ts`, which works them out from the time alone, so the sky in town, the browser and the server agree. The seasons are the real ones, and the weather changes every three hours of the game. `SEASONS` and `SKIES` in `convex/lib/fishing.ts` say what each of them does, and `season` and `sky` in `CATCHES` when a kind bites more. Out of season a fish is rarer but never gone, so the fish book can be finished at any time of the year. What counts is the moment of the cast.
- **The fish book**, under Fish on the phone, belongs to both of you. It keeps the longest of every kind and who caught it.
- **Speeds.** `pace` in `CATCHES` says whether a fish darts or leans on the line. The reel turns faster the longer you hold, and whoever strikes within half a second has half the work.
- **Tackle** is bought in the same place and belongs to both of you: `TACKLE` has the prices, and `line.ts` says what each of them does. What changes the catch, such as the fly and the glow stick, is part of the cast. A `price` of `null` is a prize that no shop sells.
- **Trash** pays what `pays` in `CATCHES` says. Every step in `CLEANER` makes the river cleaner, which the town pays for, and which brings more salmon.
- **The bucket** holds five for the pet, and eight once you unlocked the bigger one. Serve them at the bowl. Which ones it loves is different in every flat and never changes. At the sink they become fillets for the pan, `filletsOf` says how many, and salmon is told apart from all other fish.
- **Selling.** Hannes at the pub buys whatever is in the bucket, one by one or all at once, while the pub is open. `priceOf` in `convex/lib/fishing.ts` works out what a fish pays from its weight and from how often its kind bites, so a shift still pays more. The server takes the kind and the length only to find the fish in the bucket.
- **The licence** is under Fish on the phone, for each of you: the questions in `EXAM` and `LICENCE_FEE`. You can fish without one. Your partner can call the police while you stand at the water without one, or at the pond.
- **Getting caught.** A warden with a dachshund walks along every water. When he comes follows from the time alone, in `wardenAt`, so both browsers see him at the same moment and the server knows it too. `WARDEN` says how often and how long the warning is. Whoever packs up in time gets away. The first time he only talks. After that he empties the bucket and calls the police, with the offence `fishing` or `poaching`. If they are already busy with you, or have not arrived in this home yet, he takes €10.
- **Tasks** are in `TASKS`, in the order the fish book shows them. `has` counts from what the home has stored, so what was done before a task existed counts too, and it pays with the next catch. The last one is Old Heinz. He bites only when all the others are done, and brings the golden rod.
- **Your partner** sees the rod, the float and the catch. Their browser goes by your move, and guesses how far out the float is.
- **Unlocks** are in `UNLOCKS`, for the tackle that nobody sells. `has` counts from what the home has stored and `needs` says how much it takes, so the fish book can show what is still missing. Whatever is reached is stored with the rest of the tackle at the next catch, and stays even if the count goes down later.
- **To add a fish**, add it to `CATCHES` in `convex/lib/fishing.ts` and its looks to `LOOKS` in `looks.ts`. The picture in the book and the body in your hands are both drawn from those.
- **Strays** are the lobster, the shrimp and the octopus, with `stray` in `CATCHES`. They count as fish everywhere, but have a page of their own in the fish book. They have no fish shape, so `paintThing` in `paint.ts` draws their picture and `strays.ts` builds their body.
- **To fish somewhere else**, such as in a lake, add the place to `WATERS`. `beat` is the way the warden walks there. A test checks that both of you can stand there, that nothing stands in his way and that every cast lands in the water, for water that is on the map of the town.

### Friday

Beer in town every Friday evening, at the long table beside the pub.

- **When** is in `time.ts`: from 18:00 to 24:00 on every Friday of the game, so once in 14 real hours, for half an hour. Everything follows from the clock, and nothing about it is stored.
- **The reminder** is in the to-do list of both players from 15:00, and a line at the top says it at 17:00 and at 18:00. The map puts the pub first while it lasts, and the calendar has it on every Friday.
- **The regulars** are Uwe, Dr. Yilmaz and Herr Brammer. They finish their round, walk to the table and go back at midnight, see `REGULARS` in `places.ts` and `onFriday` in `people/routes.ts`. To add one, give them a way there that ends at a place of their own. A test checks that it leads through nothing solid.
- **At the table** you can order without going to the counter, on any day when the pub is open. Four people fit on your side, so the neighbours can come too.

### Forum

The forum on the phone and the computer, where players and townspeople write about what they hate, comment and vote.

- **Its name** is `FORUM_NAME` in `convex/lib/forum.ts`, with all limits and waiting times.
- **What the town writes** is in `convex/lib/forumLines.ts`: answers by topic, comebacks, and complaints about what happened in a flat. Those are picked by the `kind` of a diary event, so a feature with new kinds adds lines to `RANTS_ABOUT`.
- **Players stay secret.** They pick a name for the forum, and not even their partner is told which one is theirs.
- **Three reports** from different people and flats hide a post for everyone. To bring it back, set `hidden` to `false` in the `posts` table of the Convex dashboard. The reports themselves are in the `reports` table.
- **Posts and comments** share the `posts` table. A comment has a `postId`, a post has none. The number of comments is in the sharded counter, see `convex/lib/posts.ts`. Everybody has one vote for each post or comment, a row in `votes` that says who and whether it is up. `score` goes up and down with it, so always vote with `setVote` in `convex/lib/votes.ts`. Voting the same way again takes the vote back.

### Insurance

The BKK Heidschnucke, which is made up, and its health insurance cards. They expire, the next one needs a photo, and Dr. Husten on Marktstraße wants to see it.

- **Everything follows from times** that are stored: when the card expires, when the letter was read, when the photo was sent. `phaseOf` in `convex/lib/insurance.ts` turns them into the next step, so nothing has to run. A card lasts three days, and the first one 40 minutes.
- **The post** comes to your mailbox on the landing. Other features can use it too: spread `mailboxOf(flat)` from `world/levels.ts` into a spot, and a letter sticks out for as long as the spot is there.
- **The photo** is taken in front of the white wardrobe. Your partner gets three and picks which one is sent. You find out when you open the envelope: `view` never returns a photo that is still on its way. The self-timer works alone, and never picks a good one.
- **How you stand counts.** Whoever laughs, dances or turns around in front of the camera is among the three like that. See `posedAs`.
- **The doctor** heals for free with a valid card and pays a bonus for one check-up per card. Without one it costs €25, which you get back with a new card within the hour. Nothing else happens to anyone with an expired card.
- **To add a photo**, add it to `shotValidator` and `SHOTS` in `convex/lib/insurance.ts`, and how it is taken to `SETUPS` in `photo.tsx`.

### Kitchen

The fridge and the cupboard open from close by, and whatever you see in there you can take. Your partner sees the open door too. Food and dishes are `FOOD` and `DISHES` in `convex/lib/kitchen.ts`, their bodies are in `things.tsx` and their places on the shelves in `places.ts`. A flat that never bought anything has a starter stock.

What you hold still counts as in stock, so nothing gets lost with a connection or a trip to jail. Only the table is told apart, because things stay there. Pet food moves from the inventory, which waits by the door, to `kitchen.away` when you put it in the fridge. The shopping bag does that for all of it at once, and a notice says what went behind the other door. The door stays open while you take things, up to `MAX_ARMFUL` in `items.ts`, and two or more are carried on a tray (`armful.ts`). An armful is one item to carry, such as `kitchen-plates+glasses`, and goes on the table or in the pan all at once: whatever does not fit there stays in your hands. Pet food is carried one at a time, and the fridge and the cupboard offer to swap it for something else.

The supermarket sells everything in `FOOD` that is not `caught`, in packs, from the same shelves as the pet food (`GROCERIES` in `features/store/places.ts`). It stays in `kitchen.bag`, which waits by the door, until somebody carries it to the fridge or the cupboard.

Cooking is in `convex/lib/cooking.ts`: what is in the pan decides the dish (`DISHES_COOKED`), and how long it was on the heat decides how good it gets. A recipe takes one of each of its ingredients and nothing else, and what the game says about that is in `convex/lib/recipes.ts`. Dishes with an `after` have to be learned first: that names what teaches them (`LESSONS`), and `learn` in `convex/lib/cookbook.ts` is called where it happens. The cookbook at the stove shows all of them. A dish needs 30 seconds and three rounds of stirring to be perfect, burns after 90, and the stove goes off by itself after three minutes. All of that follows from `hotAt`, so nothing has to run in the background. A dish is two portions, one for each side of the dining table. A set table and a candle make it better, and eating together calms you both down. You are full afterwards, just like after a döner. The plates have to be washed at the sink.

Dishes with `pet` are cooked for the pet, and go from the pan into its bowl (`serveToPet`). Every pet has a favourite among them, loves whatever is perfect, and refuses what is raw or burnt (`petVerdict`).

### Milestones

Things worth remembering, reached together and paid once, under Milestones on the phone or the computer.

- **They are checked** at the end of a mutation that changed something they depend on. Each one says under `reads` which values those are, or under `on` which kind of line in the diary it waits for. Every deploy also pays whatever a flat had earned before but never got, such as a milestone that is new, see `payMilestones` in `convex/migrations.ts`.
- **They move along** with a player, so nobody is paid for the same one twice.
- **The list is a sticker map.** The groups are its regions, and `layOut` in `src/game/features/milestones/map.ts` finds the places for any width. A place stays empty until its milestone is reached. Then the sticker waits at the top, and either player sticks it in for both, see `stick` in `convex/model/milestones.ts`.
- **To add one**, add a line to `MILESTONES` in `convex/lib/milestones.ts` and draw its sticker in `src/game/features/milestones/stickers.tsx`. With `needs`, the map says "Comes on a later evening" until that has arrived in the flat.

### Museum

The Spielmuseum in Poststraße: three floors of old toys, with stairs that you walk up. The door is in the green wall, under the yellow sign, and one family card lets both of you in for a day. It closes at 18:00, but nobody who is inside has to leave. The rooms follow the real museum. The toys are modelled for this game.

- **The floors** are three places, `museum`, `museum-up` and `museum-top`, and lie exactly above each other in `places.ts`. `height` in a level says how high the stairs are, and `floorAt` hands you over to the next floor halfway. All three stay built, so nothing loads on the stairs. Keep as many lamps on each, or the picture stops for a moment.
- **Dingley Hall** has two dolls that look like you and copy what you do.
- **Toys** run from the moment someone started them, so both of you see the same.
- **The board game** on the floor is for the two of you, or against Frau Ebel from the ticket desk. The rules are in `convex/lib/museum.ts`. The server says what happened last, and `board.tsx` acts it out. Kicking out a piece that was nearly home makes your partner angry, see Anger.
- **The blackboard** in the yellow box keeps what you write on it for your partner.
- **One chess piece is missing.** It is one of the Easter eggs, see People. The flat that brings it back never pays again.
- **The view** from up there, `src/assets/soltau/from-museum.webp`, is a picture of the town in this game. Take a new one when the houses across the street change.

### Obsessions

Collecting things you do not need, and showing them off. Each player can get obsessed with traffic cones, trading cards, old devices, AI, garden gnomes or sourdough starters, under Hobby on the phone or the computer. Every obsession has six pieces, and someone in town who shares it and sells them.

- **Pieces** come from the seller, from surprise boxes and from boxes labelled "Zu verschenken" on the pavement, which also hold things for your partner. Two of the same can be sold or swapped with the neighbours, on the cork board on the landing, if both sides collect what they get. Only one of each moves along when a player leaves the flat.
- **Going without** for 15 minutes makes grumpy: sellers refuse to haggle, and things get ordered by accident. A new piece helps, and so does a partner who asks about it.
- **To add a piece**, add it to `PIECES` in `convex/lib/trash.ts`, model it in `src/game/features/trash/used.tsx`, and say what leaves it: `LEFT_BY_FOOD` for groceries, `LEFT_OF_FOOD` for pet food and treats, or `addTrash` anywhere else.
- **Meat and fish** go in the Restmüll and everything else you cooked in Bio, as in the [guide for Soltau](https://www.ahk-heidekreis.de/_Resources/Persistent/0/c/3/9/0c39c88263c8adf49fff155af9cb6cf3f0a7178c/Abfallwegweiser%202025_Stand_01042025.pdf).
- **Townspeople** who share an obsession can call `soothe` in `convex/model/obsessions.ts` when a player talks to them.

### Offices

The Ausländerbehörde and the Agentur für Arbeit, two rooms with waiting numbers. Nobody has to go, and nothing happens to anyone without a permit. The jokes are about paperwork, never about people.

- **Where:** the Agentur für Arbeit is where it really is, across the car park from the supermarket. The nearest real Ausländerbehörde is in Bad Fallingbostel, so you get there by train from the station. The doors are in `places.ts`, and both rooms share `OFFICE_LEVEL`.
- **Numbers** belong to the flat and not to a player, so one of you can wait while the other runs for a paper. Everything follows from `calledAt`, so nothing has to run. An unanswered number is lost after two minutes.
- **The folder** needs four papers, and the counter only admits to one new one at a time. After five minutes of printing, the cards for both players are in the boxes. A permit moves along to the next flat.
- **Jobs** hang on the board, three at a time, and change every 20 minutes. A good answer in the interview pays more. With a permit there is one job more. They run as ordinary shifts and are paid by `finishShift` in `convex/model/house.ts`.
- **To add a job or a paper**, add it to `JOBS` or `PAPERS` in `convex/lib/offices.ts`. A paper also needs a place to get it from, in `convex/model/offices.ts` and `use-offices.tsx`.

### People

The townspeople, and grandma next door. Their names and opinions are in `convex/lib/townspeople.ts`; their looks and presents are in `FOLK` in `convex/lib/people.ts`, and what they need done is in `convex/lib/errands.ts`.

- **Their day** is in `routes.ts`. Where someone is follows from the clock alone, so both players meet the same people and nothing is sent. They stop when you come close.
- **Only the five closest are drawn**, because each body takes time to draw.
- **They remember each player**, from -5 to 10, and `LEVELS` in `convex/lib/people.ts` turns that into a level: stranger, acquaintance, friend, good friend and best friend. Saying moin only gets you to the second one, and favours do the rest. Friends give one present, and from good friend on they pay more for a favour. The level is worked out whenever it is shown, so only `likes` is stored. The Friends app on the phone lists everybody. Someone who is fed up only says one thing, and insulting them is an offence of the kind `insult`.
- **Favours are small jobs.** Someone gives you a thing to carry, or sends you to fetch it, and pays when it is where it belongs: with a person, or at a place in town. They ask when you walk past, or call while you are at home. It is cash, so no tax class changes it.
- **They drink something** in the street every ten minutes, and offer you the empty bottle when they are done. A coin turns over their head for as long as you can have it. It goes into your bag for the machine, see Sleep. Whoever is fed up with you keeps theirs. Who drinks what, when, and what they say is in `convex/lib/empties.ts`.
- **To add a favour**, add it to `ERRANDS`. A new thing needs a shape in `things.tsx` and a width in `index.tsx`, and a new place needs a spot in `errand-spots.ts`.
- **Your flat can rename and restyle them.** Nobody else sees that.
- **Grandma** knows what is in your diary, and minds the pet. After ten minutes with her it comes back fuller.
- **Her day** is in `grandma.ts` and goes by the game’s hours: she watches the street, runs errands, checks your bins and has her Mittagsruhe. Her front door is shut until somebody rings, and then she is there for both of you and not at her window. While she minds your pet she stays at home.
- **Her cookies** cool on a stool beside her door. Carry them in and you get one. Smash them, run or jump with the plate, or run into the stool, and she is furious at whoever it was for 15 minutes: she shouts whenever she sees them, minds no pet for them and wants no favours, until they say sorry and pay. Both of you see it. The times, the price and what she shouts are in `convex/lib/cookies.ts`, and when a plate falls is in `stool.ts`.
- **Easter eggs** are listed in `EGGS`. Where they lie, and when, is in `eggs.ts`: some are only out at night or once another one was found. The ones that are not a thing but something you do are in `use-moments.ts`.

### Police

Offences, the police at the door and a night in jail. Every weight, price, chance and time is in `convex/lib/police.ts`.

- **Crimes:** pocket something at the supermarket, ring a neighbour's bell and run, take a traffic cone home, paint your pet on a power box, or play music too loudly. Quiet hours count more. The server decides who gets caught, and each crime has a pause before it can happen again.
- **Offences** come from `offend` in `convex/lib/players.ts`, which any feature can call. To give a new one its own weight and wording, add it to `OFFENCES`. Offences that are not listed there count as well.
- **Witnesses** are the townspeople. Whoever sees you do something shady in the street stops and looks at you, with an eye over their head that fills up. Out of sight or behaving yourself, they calm down. Once it is full they call the police, and you have 12 seconds to reach them and explain yourself or pay. Running home does not end the call. Being told on is an offence on top of what you did. Friends never tell, people who cannot stand you are quicker, and Grandma takes no money. They look ahead, and not through houses, so wait until they turn around. What people mind, how much and how far they see is in `convex/lib/witnesses.ts`. For something new, add it to `SHADY` and call `didShady` for a moment or `useShady` for as long as it goes on, both in `src/game/features/people/shady.ts`. The browser says who saw it, because who stands where is only known there.
- **The visit** starts when someone who is playing has done enough. They can make excuses, pay or go along, and their partner can lie for them or tell on them. If nobody does anything, the fine is taken, or it is jail if there is not enough money. If the suspect has closed the game, the police leave and nothing happens.
- **Jail** takes five minutes. A well played tune on the harmonica takes off a few seconds. The cell is `src/game/world/jail.tsx`, and the visitors' side is `cell-scene.tsx`. A partner can visit or pay bail at the police station across the street.
- **The loudspeaker** beside the bookshelf works from the first evening, long before the police do. After 15 seconds a neighbour bangs on the wall, and the pet sulks. If it still plays 12 seconds later, Herr Brammer is at the door, which is a trouble of its own, see Trouble. The song is `useSong` in `sounds.ts`.

### Racing

A red and a blue race car stand at a start on the edge of the car park, under "Car race" on the map. One lap goes about a kilometre through the streets of Soltau.

- **A race**: get into a car and choose to race your partner or the clock. A race for two starts once both have asked for it. Three red lamps count down, green means go, and the yellow arrows on the road show the way. Whoever is back at the line first wins.
- **A shortcut does not count.** `course.ts` has the points of the lap in order, and all of them have to be passed. Off the road the car is slow, see `speeds.ts`. Whoever is stuck stops and chooses "Back on the road".
- **The browser of the driver** measures the time, and the server only takes one that fits its own clock, see `finish` in `convex/lib/racing.ts`. So the faster time wins, and not the faster connection.
- **The cars** drive, sound and look like Grandma's, with the code of Driving. They brake for people, and they go through each other, because each of you sees the other one a moment late.
- **Leaving the car** gives up, however that happens: getting out, going home by the map or being taken away. A `Ride` in `world/walker.ts` has `left` for that.
- **To change the course**, change its points. A test drives a lap in both cars, and fails when anything stands in the way or a townsperson walks across.

### Rental

E-bikes and e-scooters of Husch, a company that is made up. Six rows of them stand about in town, two of each kind, so that both of you can ride at the same time.

- **Renting**: stand next to one and press E. Every hour that has begun on the clock of the game costs €1, and that is five real minutes. It never costs more than €10. `PER_HOUR` and the other prices are in `convex/lib/rental.ts`.
- **The timer** stands next to the clock with the price so far. It keeps running when you get off, so you can go into a shop, find your bike on the map and ride on. It stops when you give the bike back, and then you pay. Nobody has to come back to the row for that. A bike that was given back stays there for a day in the game, and then it is back in its row.
- **One each**: whoever takes another one gives the first one back. Your partner can't take the one you rented while you play. Once you have left the game they can, and that ends your ride. The timer pauses while neither of you plays.
- **Fines**: the pavement and the rows are free. Whoever leaves one in the road pays €15, and on the grass €10, see `BAD_SPOTS`. The button says so before you press it. The browser says what the ground is made of, because only it has the picture of the town. The fine is due when you give it back, not when you only get off.
- **How they ride** is in `roll.ts`. The bike is faster and does not mind grass much, the scooter gets away quicker and hates it. Both brake and ring by themselves for people in the way.
- **Tricks**, on anything you ride: Space hops, F is a wheelie, G spins once around in the air, and H puts your hands up. On a phone they are buttons that show while you roll. They need some speed, and nobody steers in the air. `tricks.ts` says how long each one takes and how the bike moves in it. The move that is sent along says the trick too, as in `bike+wheelie`, so your partner and the neighbours see it. `kindOf` in `convex/lib/rental.ts` reads the bike from such a move. To add a trick, add it to `TRICKS` and `poseOf`.
- **Riders**: `riders.ts` works out the lean, the pedals, the handlebars and where hands and feet go, for you, your partner and the neighbours. Everybody else only hears where the rider is, as with the car, and sees the rest follow from that. In `world/person.tsx`, `grips` and `feet` put hands and soles on anything that moves.
- **Things to carry** lie in the basket of the bike. A scooter needs both hands. The pet does not come along, and nobody rides after a drink.
- **Your own bike** stands in the rack in front of the house and is free to ride. It is `OWN_BIKE` in `convex/lib/rental.ts` and goes through the same code as the others, so the two of you share one and see each other on it. Stop anywhere to get off, and close to the rack it rolls back into it. A day later it is back there by itself. Thieves only come while it is in the rack, and a stolen one can be ridden again as soon as you have it back.
- **Closing the page on the way** leaves the bike where the server last heard of it. A rented one is still yours when you come back.
- **To add a row**, add it to `STANDS`. Tests check that there is room to stand, to park and to ride away.

### Post

Now and then the courier says "Whoops!" and takes a parcel to the post office in town instead of to your door.

- **When it happens** is `isMissed` in `convex/lib/post.ts`: one box in four, but never on the first evening, never within 25 minutes of the last one, and never with something in it that the pet needs or wishes for. Shopping at the supermarket is not affected.
- **Nothing gets lost.** The parcel waits in `households.post` for as long as it takes, for either of you, and everything else is delivered meanwhile. Whoever collects it carries it home. Put down on the way, it lies by your front door like any other parcel.
- **The office** is a counter on the way north from your house, at `OFFICE`. The map marks it, and so does the to-do list of both players.

### Settle

Who has to do a job? Rock paper scissors, a coin, dice or two fists with a treat in one of them decide. Jobs, ways and wording are in `convex/lib/settle.ts`.

- **A round** starts at your partner or on the phone. It waits for whoever is away, and nobody hears what the other one has picked before both have. The server tosses the coin and rolls the dice. After a tie you go again, and either of you can call it off.
- **The end of it** plays on both screens at once. Whoever was away sees it when they come back, until the job is done. `show.tsx` acts it out and `drawings.tsx` has the hands, in your colors.
- **The loser** has the job at the top of their to-do list. Nobody forces them. If the other one does it after all, the diary says so.
- **A new job** goes into `JOBS`, with its icon in `icons.tsx`. Call `jobDone` in `convex/model/settle.ts` where it is finished.

### Sleep

Going to bed while your partner gathers things for you.

- **Sleeping:** choose it at the bed. Closing the game does it for you after five minutes, or once your shift is over. You sleep until you wake up, or until your partner wakes you.
- **Energy** lasts 16 hours in the game, which are 80 minutes, and is full after ten minutes asleep. `energyLevel` in `convex/lib/sleep.ts` works it out from stored times. Tired people drop bottles.
- **Pfand:** bottles stand next to bins and benches in `BOTTLE_SPOTS`, and townspeople give you their empty ones. The machine at the supermarket pays 8, 15 or 25 cents each, up to €15 a day in the game per flat. The wallet only holds whole euros, so spare cents wait in `change`.
- **Bags** grow with what you find: small, big and huge, see `BAGS`. Once even the huge one is full, there are two ways to take more. A rented e-bike or e-scooter adds `ON_BOARD` for as long as you ride it, and you collect and return from the saddle. Whoever gets off keeps every bottle. Grandma's car takes up to `MAX_TRUNK`, and either of you can load it, also while the other one waits at the wheel. A flat that does not have the car yet does without. What is in the car belongs to both of you, and the machine takes it while the car stands within `CAR_REACH`. Whatever puts bottles in a bag calls `gather` in `convex/model/sleep.ts`.
- **`aboard`** on a spot offers it while you ride a bike or a scooter, in the list with getting off.
- **Finds** turn up in town for whoever is asleep, two at once, then two every 90 seconds, twelve a night. One of the two is close to home, in `FIND_SPOTS`, and the other can be anywhere in town, in `FAR_SPOTS`. What there is and what it does is in `FINDS`, and `ROUNDS` says which half it belongs to. A new one also needs a shape, see `Found`. They are worked out from when that person fell asleep, so nothing has to run. What the partner brings home waits by the bed.

### Sleepwalking

Chores somebody does while asleep, once they have paid to learn them.

- **Habits** are bought once in the Sleepwalking app, with the money of the flat: feeding the pet, washing up and taking out the trash. Each player has their own in `households.sleep`, switches them on and off, and keeps them when moving out.
- **The walk** starts 30 seconds after falling asleep, if something needs doing, and each chore is done once a sleep. `convex/model/sleepwalk.ts` runs twice for it: once to see what is due, and once to do it all when they are back in bed. Waking up on the way leaves everything as it was. Both screens work out the steps in between from when it started, in `route.ts`.
- **Mistakes:** one time in four a chore goes a little wrong. The pet gets the wrong food, a mug breaks, or one thing lands in the wrong bin.
- **No love for it:** the pet eats, but does not count the meal for anybody.
- **A new habit** needs a line in `HABITS` (`convex/lib/sleepwalk.ts`), what it does in `JOBS` (`convex/model/sleepwalk.ts`) and where it happens in `STOPS` (`route.ts`).

### Store

The supermarket you walk into, modelled on the one on Walsroder Straße. The phone and the computer still order from the same catalog.

- **Looking first:** E at a shelf shows the thing, its price and what the pet thought of it last time. Only then does it go in the basket.
- **One basket for two**, in `households.store`. Whoever comes in first carries it, and both can fill it. It is put away when somebody walks in and nobody stayed with it.
- **Paying** is only possible at till 1. The browser sends the total it showed, and the server refuses if the basket has changed since. What you paid for waits by your door at home, and the bag is what you carry.
- **Spending a lot** makes a partner angry, unless they are in the store too.
- **The room** is `room.tsx`. Shelves are filled by `rows` in `stock.tsx`, which draws hundreds of things at once. Things for sale stand where `places.ts` says, in the order of the catalog.
- **Another room to walk into** needs a name in `Place` and a `Level` in `levels.ts`, and the same name in `schema.ts`, `gather.ts`, `stage.tsx`, `spots.ts` and `game.tsx`. The feature then draws all of it as its scene for that place.

### Tax

A tax return, Steuererklärung in German, for the two of you. It arrives together with the offices, after the first evening. The shoebox under the desk holds a receipt for everything the diary says you paid for.

- **A tax year** is made of shifts and not of days: `finishShift` puts every wage on a payslip with `addPayslip`, and a full year can be filed. What was held back too much comes back. Married players are taxed together, so III and V usually end in a bill.
- **The form** is for both at once. Receipts go on four piles, a few questions have creative answers, and Frau Quast's eyebrow shows how likely she is to visit. Every change clears the signatures. Whoever is away can be signed for.
- **Frau Quast** comes to the flat and asks both of you the same questions, without telling anyone what the other said. Two answers that match save the claim. Being caught twice counts as an offence with the police.
- **The Finanzamt** has moved into another public building, because the real one, on Rühberg, is outside of the map. Its letterbox takes post at any hour, and Frau Quast works on Sundays. Its letter comes to your mailbox. Nobody has to file, except who owes something. They get two reminders and then an estimate, and only while somebody plays.
- **To add a receipt**, give the diary line a `kind` and a negative `money`, and add the kind to `SOURCES` in `convex/lib/tax.ts`. Questions and form fields are there as well.

### Thread

A ball of thread on the coffee table. Whoever takes it drags the end over the floor, and the pet hunts it.

- **The hunt** is in `chase.ts`. It runs after the end, makes itself small, jumps, and holds on until you pull it away with E, walk off with it, or it gets bored. An end that lies still after that is not alive, until it moves again. It does not play while it is cross, in the bath or on a lap.
- **The thread** is a rope of points in `thread.ts` that is kept outside of React. Each browser works it out on its own from where the holder stands, so nothing about it is sent. Your partner sees the same game, but not to the centimetre.
- **What it is worth**: three catches are one game, and `thread.played` counts one every 90 seconds. It is free, so it is worth less than a bought toy or a box. The numbers are in `convex/lib/thread.ts`.
- **It stays at home.** There is one ball, so only one of you can play with it at a time.

### Tiergarten

A small zoo in the grove between the toy museum and the old town, with red deer, wild boars, alpacas, a brown bear, otters, ducks, swans, meerkats and a snowy owl. It is the calm place in the game: sit down, watch, and feel better.

- **The benches** are in `BENCHES` in `convex/lib/tiergarten.ts`, each with the animal you see from it. Two people fit on one. Sitting down turns the view towards the animals.
- **A break** is three minutes. Each one gives energy and health, and takes off a little anger from both when your partner sits beside you. Getting up early keeps the minutes you had. After all three you are relaxed for 20 minutes, and sitting is only nice.
- **The animals** are in `herds.ts`. Where they are follows from the server's clock, so both players see the same deer do the same thing and nothing is sent. They are only loaded when somebody is near.
- **The layout** is in `places.ts`: enclosures, paths, pond and signs. It also takes the trees out of the way that stood there, and gives the others a trunk. A test checks that every bench can be reached and that no animal walks through a fence, a tree or another animal.
- **To add an animal**, put its model in `src/assets/models/zoo`, facing south with its feet on the ground. One that walks needs the movements `Idle` and `Walk`, and its natural speed in `animals.tsx`.

### Heide Park

The theme park outside of town, at its real place on the map. It is there from the first evening. You get there from the map, where its name waits at the edge because the park is outside of the picture, walk in through the gate, and ride a wooden roller coaster side by side. The ride has a name of its own, and no logo or sign is copied from the real park.

- **The layout** is in `layout.ts`, drawn after a map of the real park: lakes, paths, railway, rafting course, gate, huts and lamps. The board behind the gate shows a map that is drawn from the same lines. A test checks that you can walk to the ride and that nothing stands on a path or in the water.
- **The track** is in `track.ts`: straight pieces, bends and heights. Speed, times and how far it leans follow from that. Two trains take turns, each a little under a minute and a half on the way.
- **Riding** sends nothing. Where a train is follows from the server's clock. Whoever sits in it stands still in the station for everybody else, and where exactly says which train, row and side they are in. Space puts your hands up. The pet has to stay at home.
- **Getting off** calls `heidepark.rode`, the only call of a ride. Two who get off together lose a little anger, and once an evening the diary says so.
- **It loads** when somebody is there. To the rest of the game, the park is a few numbers: where you can walk, and its trees.
- **To add a ride**, there is room at the lake in the west, on the green in the middle, and in the south. The rafting course has water and the railway has rails, and nothing goes round on them yet.

### Toes

Running into a table or the bed ends with a sore toe, and so does cutting a corner at walking pace. Walking up to a table does not. What a toe can find has a `toe` in `levels.ts`, and `stub.ts` says when it hurts. It costs one point of health, never enough to die of.

### Trash

Mülltrennung: carrying the flat's trash down to five bins outside the house, and sorting it the way Soltau does.

- **Pieces** only come from what you use, and lie in front of the bin in the kitchen, ten at most. Cooking leaves peelings and shells, and the packaging once the last one out of a pack is gone. Pet food, treats, toys, drinks, dinners by candlelight, baths, gifts and letters leave something too. Any feature can add pieces with `addTrash` in `convex/model/trash.ts`.
- **A free box** for the pet lies in there now and then: the first one at once, and the next one six hours in the game after somebody took one, see `FREE_BOX_EVERY_MS`. Nobody saves them up by waiting.
- **The bins** are Papier, Gelbe Tonne, Bio and Restmüll, against the wall by your front door, and the Altglas container at the corner. The [waste guide](https://www.ahk-heidekreis.de/service/abfall-abc.html) for Soltau has a yellow bin, not a yellow sack, and collects glass in containers on the street. Take everything down in one go, then press E at the right bin for each piece. The game says at once whether that was right, and why.
- **Mistakes** lie on the lid for three minutes, and either player can take them out again. After that Herr Brammer looks, if somebody is there: €2 for each piece, €6 at most, everything back up in the flat, and a sign.
- **Ten in a row** by the two of you together pay €5, and the sign goes away.
- **To add a piece**, add it to `PIECES` in `convex/lib/trash.ts` and model it in `src/game/features/trash/pieces.tsx`.

### Trick

Teaching the pet to give paw. Both of you teach the same pet, and it remembers who did how much of it.

- **A lesson** is five lifts of the paw. Say "Good!" while it is up and the pet learns something, say it at any other time and it forgets a little. Then it needs a break, whoever teaches next. A dog needs two good lessons, a cat three.
- **When the paw goes up** follows from the start of the lesson, in `liftAt` in `convex/lib/trick.ts`, so both screens show the same and the server knows whether the praise came in time.
- **Asking for it** works from then on, and not always. Whoever taught more has better chances, and whoever just had the paw has worse ones, see `gives`. Getting it counts a little for the evening, as `paw` in `convex/lib/favourite.ts`.
- **The paw and the hand** are `givePaw` in `world/pet-body.tsx` and `paw` in `features/care/hands.tsx`. They work with every body, so a new pet needs nothing for it.

### Trouble

Lost wallets, stolen bikes, leaking pipes and complaining neighbours.

- **One trouble at a time** is stored in `households.trouble.now` and begins through the `event` hook. It ends when someone deals with it, or at `endsAt`. Missing that costs money only if somebody was online and free a minute before the end, and still is.
- **The bike** has a trouble of its own, so that other things can go wrong while it is gone. The server keeps the way to it secret and sends only the clues that were found.
- **Rules, prices and timings** are in `convex/lib/trouble.ts`. To add a trouble, describe it in `troubleValidator`, `LASTS_MS`, `begin` and `nextKind`, and give it a line in `STARTS` and an end in `expire` in `convex/model/trouble.ts`.
- **Places in town** are in `places.ts`, each of them checked to be somewhere you can stand.
- **Wallets and parcels** go back to the townspeople themselves, wherever their day has taken them. Their place, name and look come from the people feature.
- **Offences** it reports: `wallet` for keeping the cash, `parcel` for opening somebody else's, and `bike` for being seen taking your bike back.

### Visits

Ring at a neighbour's door, and if they let you in you can look around, meet the pet and eat their food.

- **Getting in:** whoever rings waits at the door for a minute. Somebody who is at home gets a card, and lets in everybody from that flat who stands there. Nobody visits with a pet on the lead or in the carrier.
- **A guest is at a place of their own**, `visit`, which looks like the flat. So nothing that works in your own flat works there, and everything a guest does goes by the flat they live in. They never see your money, diary or parcels, or what the pet loves.
- **Food:** something out of the fridge or the cupboard that needs no cooking, or a portion that is on the table. It is gone for the hosts, whose diary says so. Then the guest is full, as after a döner.
- **The pet** can be stroked, and shows what it thinks of that. It does not love anybody more or less for it.
- **It ends** when the guest leaves, when a host says goodbye at the front door, a few seconds after the last host has gone, or when the guest reloads the page or goes offline.
- **Who may see what** is in `convex/lib/visiting.ts`, where `flatOpenToCaller` guards every query. The rules are in `convex/lib/visits.ts`, and what a flat stores is `households.visits`. Only the host's flat stores a visit: `visitOf` finds it by the guest.

### Walkies

Walking the pet through town, and strolling with your partner. Every chance, price and time is in `convex/lib/walkies.ts`.

- **A walk** starts at the front door, on a lead or, for a cat, in the carrier. It ends at home, and also with a shift, a closed game, jail, a death, or ten minutes without a step. A longer walk is more fun, up to a point, time in the carrier counts for less, and the diary gets one line.
- **Where the pet is** is `households.petAt`, as for every feature. What is stored in `households.walkies` counts only while `petAt` agrees, so jail or moving out can take the pet away without asking here. See `walkOf` and `lostOf`.
- **On the way** the server lets something happen about twice a minute: dogs smell things and leave things behind, cats sit down, and both meet Karlo, Strolch or Bismarck. The same thing never comes twice in a row, and two people hand in hand are left alone more often. What a pet can dig up is limited per day. Both screens show the same. To add something, give it a kind, a duration and a chance in `KINDS`, an end in `timeIsUp`, and words in `words.ts`.
- **A pile** that nobody picks up is an offence of the kind `pile`. It stays for 20 minutes, and either player can still take it away.
- **Running off:** pulling hard or a bad meeting can cost you the pet, and your partner will mention it. The map shows roughly where to listen. A dog comes when it is called, and a cat runs on once unless you come crouching. After ten minutes it is back by itself.
- **Going missing:** after the first evening it can also slip out of the flat by itself, at most once a day in the game. Nobody knows where it went, so you ask around: everybody in town says whether they saw it and who to ask next, and each of three clues makes the area on the map smaller. Both of you see every clue, someone who is fed up with you gives none, and finding it counts with the favourite. After 15 minutes it is back by itself. Who can have seen it and what everybody says are in `WITNESSES` and `NOT_SEEN` in `convex/lib/missing.ts`.
- **Indoors:** no pets. One on the lead waits beside the door of the supermarket, the museum or an office, and whatever it was up to ends there. A new building needs a line in `WAITS_AT` in `places.ts`.
- **Hiding places** and benches are in `HIDEOUTS` and `places.ts`, each of them checked to be somewhere you can stand.
- **Strolling:** whoever takes a hand is led until they walk off by themselves or one of you sits down. Where they walk and what the pet does to them is in `led.ts` and `pal.ts`. Hands, a shared bench and a coffee from the café make both of you a little less angry.
