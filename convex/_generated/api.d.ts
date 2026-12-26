/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as air from "../air.js";
import type * as anger from "../anger.js";
import type * as auth from "../auth.js";
import type * as bath from "../bath.js";
import type * as benefits from "../benefits.js";
import type * as care from "../care.js";
import type * as clock from "../clock.js";
import type * as cookies from "../cookies.js";
import type * as death from "../death.js";
import type * as doner from "../doner.js";
import type * as drinks from "../drinks.js";
import type * as driving from "../driving.js";
import type * as events from "../events.js";
import type * as family from "../family.js";
import type * as favourite from "../favourite.js";
import type * as fishing from "../fishing.js";
import type * as forum from "../forum.js";
import type * as game from "../game.js";
import type * as heidepark from "../heidepark.js";
import type * as home from "../home.js";
import type * as house from "../house.js";
import type * as households from "../households.js";
import type * as insurance from "../insurance.js";
import type * as kitchen from "../kitchen.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_account from "../lib/account.js";
import type * as lib_activities from "../lib/activities.js";
import type * as lib_air from "../lib/air.js";
import type * as lib_anger from "../lib/anger.js";
import type * as lib_arrivals from "../lib/arrivals.js";
import type * as lib_backups from "../lib/backups.js";
import type * as lib_bath from "../lib/bath.js";
import type * as lib_bedtime from "../lib/bedtime.js";
import type * as lib_benefits from "../lib/benefits.js";
import type * as lib_bowl from "../lib/bowl.js";
import type * as lib_box from "../lib/box.js";
import type * as lib_care from "../lib/care.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_checkIn from "../lib/checkIn.js";
import type * as lib_clock from "../lib/clock.js";
import type * as lib_cookbook from "../lib/cookbook.js";
import type * as lib_cookies from "../lib/cookies.js";
import type * as lib_cooking from "../lib/cooking.js";
import type * as lib_coordinates from "../lib/coordinates.js";
import type * as lib_death from "../lib/death.js";
import type * as lib_doing from "../lib/doing.js";
import type * as lib_doner from "../lib/doner.js";
import type * as lib_drinks from "../lib/drinks.js";
import type * as lib_driving from "../lib/driving.js";
import type * as lib_empties from "../lib/empties.js";
import type * as lib_errands from "../lib/errands.js";
import type * as lib_events from "../lib/events.js";
import type * as lib_family from "../lib/family.js";
import type * as lib_favourite from "../lib/favourite.js";
import type * as lib_features from "../lib/features.js";
import type * as lib_fishing from "../lib/fishing.js";
import type * as lib_forum from "../lib/forum.js";
import type * as lib_forumLines from "../lib/forumLines.js";
import type * as lib_functions from "../lib/functions.js";
import type * as lib_health from "../lib/health.js";
import type * as lib_heidepark from "../lib/heidepark.js";
import type * as lib_homeView from "../lib/homeView.js";
import type * as lib_hours from "../lib/hours.js";
import type * as lib_house from "../lib/house.js";
import type * as lib_insurance from "../lib/insurance.js";
import type * as lib_joinCode from "../lib/joinCode.js";
import type * as lib_kitchen from "../lib/kitchen.js";
import type * as lib_look from "../lib/look.js";
import type * as lib_messages from "../lib/messages.js";
import type * as lib_milestones from "../lib/milestones.js";
import type * as lib_missing from "../lib/missing.js";
import type * as lib_moments from "../lib/moments.js";
import type * as lib_museum from "../lib/museum.js";
import type * as lib_names from "../lib/names.js";
import type * as lib_obsessions from "../lib/obsessions.js";
import type * as lib_offices from "../lib/offices.js";
import type * as lib_oldPresence from "../lib/oldPresence.js";
import type * as lib_online from "../lib/online.js";
import type * as lib_parked from "../lib/parked.js";
import type * as lib_password from "../lib/password.js";
import type * as lib_people from "../lib/people.js";
import type * as lib_pet from "../lib/pet.js";
import type * as lib_petAnger from "../lib/petAnger.js";
import type * as lib_petLooks from "../lib/petLooks.js";
import type * as lib_players from "../lib/players.js";
import type * as lib_police from "../lib/police.js";
import type * as lib_post from "../lib/post.js";
import type * as lib_recipes from "../lib/recipes.js";
import type * as lib_remember from "../lib/remember.js";
import type * as lib_rental from "../lib/rental.js";
import type * as lib_residents from "../lib/residents.js";
import type * as lib_rooms from "../lib/rooms.js";
import type * as lib_settle from "../lib/settle.js";
import type * as lib_site from "../lib/site.js";
import type * as lib_sleep from "../lib/sleep.js";
import type * as lib_sleepwalk from "../lib/sleepwalk.js";
import type * as lib_store from "../lib/store.js";
import type * as lib_tastes from "../lib/tastes.js";
import type * as lib_tax from "../lib/tax.js";
import type * as lib_thread from "../lib/thread.js";
import type * as lib_tiergarten from "../lib/tiergarten.js";
import type * as lib_townspeople from "../lib/townspeople.js";
import type * as lib_trash from "../lib/trash.js";
import type * as lib_treats from "../lib/treats.js";
import type * as lib_trick from "../lib/trick.js";
import type * as lib_trouble from "../lib/trouble.js";
import type * as lib_users from "../lib/users.js";
import type * as lib_visiting from "../lib/visiting.js";
import type * as lib_visits from "../lib/visits.js";
import type * as lib_walkies from "../lib/walkies.js";
import type * as lib_witnesses from "../lib/witnesses.js";
import type * as lib_words from "../lib/words.js";
import type * as messages from "../messages.js";
import type * as migrations from "../migrations.js";
import type * as milestones from "../milestones.js";
import type * as missing from "../missing.js";
import type * as move from "../move.js";
import type * as museum from "../museum.js";
import type * as neighbours from "../neighbours.js";
import type * as obsessions from "../obsessions.js";
import type * as offices from "../offices.js";
import type * as passkeys from "../passkeys.js";
import type * as people from "../people.js";
import type * as pet from "../pet.js";
import type * as players from "../players.js";
import type * as police from "../police.js";
import type * as post from "../post.js";
import type * as presence from "../presence.js";
import type * as rental from "../rental.js";
import type * as settle from "../settle.js";
import type * as sleep from "../sleep.js";
import type * as sleepwalk from "../sleepwalk.js";
import type * as stats from "../stats.js";
import type * as store from "../store.js";
import type * as tax from "../tax.js";
import type * as thread from "../thread.js";
import type * as tiergarten from "../tiergarten.js";
import type * as toes from "../toes.js";
import type * as trash from "../trash.js";
import type * as treats from "../treats.js";
import type * as trick from "../trick.js";
import type * as trouble from "../trouble.js";
import type * as users from "../users.js";
import type * as visits from "../visits.js";
import type * as walkies from "../walkies.js";
import type * as witnesses from "../witnesses.js";
import type * as work from "../work.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  air: typeof air;
  anger: typeof anger;
  auth: typeof auth;
  bath: typeof bath;
  benefits: typeof benefits;
  care: typeof care;
  clock: typeof clock;
  cookies: typeof cookies;
  death: typeof death;
  doner: typeof doner;
  drinks: typeof drinks;
  driving: typeof driving;
  events: typeof events;
  family: typeof family;
  favourite: typeof favourite;
  fishing: typeof fishing;
  forum: typeof forum;
  game: typeof game;
  heidepark: typeof heidepark;
  home: typeof home;
  house: typeof house;
  households: typeof households;
  insurance: typeof insurance;
  kitchen: typeof kitchen;
  "lib/access": typeof lib_access;
  "lib/account": typeof lib_account;
  "lib/activities": typeof lib_activities;
  "lib/air": typeof lib_air;
  "lib/anger": typeof lib_anger;
  "lib/arrivals": typeof lib_arrivals;
  "lib/backups": typeof lib_backups;
  "lib/bath": typeof lib_bath;
  "lib/bedtime": typeof lib_bedtime;
  "lib/benefits": typeof lib_benefits;
  "lib/bowl": typeof lib_bowl;
  "lib/box": typeof lib_box;
  "lib/care": typeof lib_care;
  "lib/catalog": typeof lib_catalog;
  "lib/checkIn": typeof lib_checkIn;
  "lib/clock": typeof lib_clock;
  "lib/cookbook": typeof lib_cookbook;
  "lib/cookies": typeof lib_cookies;
  "lib/cooking": typeof lib_cooking;
  "lib/coordinates": typeof lib_coordinates;
  "lib/death": typeof lib_death;
  "lib/doing": typeof lib_doing;
  "lib/doner": typeof lib_doner;
  "lib/drinks": typeof lib_drinks;
  "lib/driving": typeof lib_driving;
  "lib/empties": typeof lib_empties;
  "lib/errands": typeof lib_errands;
  "lib/events": typeof lib_events;
  "lib/family": typeof lib_family;
  "lib/favourite": typeof lib_favourite;
  "lib/features": typeof lib_features;
  "lib/fishing": typeof lib_fishing;
  "lib/forum": typeof lib_forum;
  "lib/forumLines": typeof lib_forumLines;
  "lib/functions": typeof lib_functions;
  "lib/health": typeof lib_health;
  "lib/heidepark": typeof lib_heidepark;
  "lib/homeView": typeof lib_homeView;
  "lib/hours": typeof lib_hours;
  "lib/house": typeof lib_house;
  "lib/insurance": typeof lib_insurance;
  "lib/joinCode": typeof lib_joinCode;
  "lib/kitchen": typeof lib_kitchen;
  "lib/look": typeof lib_look;
  "lib/messages": typeof lib_messages;
  "lib/milestones": typeof lib_milestones;
  "lib/missing": typeof lib_missing;
  "lib/moments": typeof lib_moments;
  "lib/museum": typeof lib_museum;
  "lib/names": typeof lib_names;
  "lib/obsessions": typeof lib_obsessions;
  "lib/offices": typeof lib_offices;
  "lib/oldPresence": typeof lib_oldPresence;
  "lib/online": typeof lib_online;
  "lib/parked": typeof lib_parked;
  "lib/password": typeof lib_password;
  "lib/people": typeof lib_people;
  "lib/pet": typeof lib_pet;
  "lib/petAnger": typeof lib_petAnger;
  "lib/petLooks": typeof lib_petLooks;
  "lib/players": typeof lib_players;
  "lib/police": typeof lib_police;
  "lib/post": typeof lib_post;
  "lib/recipes": typeof lib_recipes;
  "lib/remember": typeof lib_remember;
  "lib/rental": typeof lib_rental;
  "lib/residents": typeof lib_residents;
  "lib/rooms": typeof lib_rooms;
  "lib/settle": typeof lib_settle;
  "lib/site": typeof lib_site;
  "lib/sleep": typeof lib_sleep;
  "lib/sleepwalk": typeof lib_sleepwalk;
  "lib/store": typeof lib_store;
  "lib/tastes": typeof lib_tastes;
  "lib/tax": typeof lib_tax;
  "lib/thread": typeof lib_thread;
  "lib/tiergarten": typeof lib_tiergarten;
  "lib/townspeople": typeof lib_townspeople;
  "lib/trash": typeof lib_trash;
  "lib/treats": typeof lib_treats;
  "lib/trick": typeof lib_trick;
  "lib/trouble": typeof lib_trouble;
  "lib/users": typeof lib_users;
  "lib/visiting": typeof lib_visiting;
  "lib/visits": typeof lib_visits;
  "lib/walkies": typeof lib_walkies;
  "lib/witnesses": typeof lib_witnesses;
  "lib/words": typeof lib_words;
  messages: typeof messages;
  migrations: typeof migrations;
  milestones: typeof milestones;
  missing: typeof missing;
  move: typeof move;
  museum: typeof museum;
  neighbours: typeof neighbours;
  obsessions: typeof obsessions;
  offices: typeof offices;
  passkeys: typeof passkeys;
  people: typeof people;
  pet: typeof pet;
  players: typeof players;
  police: typeof police;
  post: typeof post;
  presence: typeof presence;
  rental: typeof rental;
  settle: typeof settle;
  sleep: typeof sleep;
  sleepwalk: typeof sleepwalk;
  stats: typeof stats;
  store: typeof store;
  tax: typeof tax;
  thread: typeof thread;
  tiergarten: typeof tiergarten;
  toes: typeof toes;
  trash: typeof trash;
  treats: typeof treats;
  trick: typeof trick;
  trouble: typeof trouble;
  users: typeof users;
  visits: typeof visits;
  walkies: typeof walkies;
  witnesses: typeof witnesses;
  work: typeof work;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authPasskey: import("@convex-dev/auth/components/passkey/_generated/component.js").ComponentApi<"authPasskey">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
  shardedCounter: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"shardedCounter">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
