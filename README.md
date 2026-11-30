# sijjel-web

The web app for sijjel, session planning for riding academies. It is a SvelteKit app rendered on the server (`adapter-node`). The browser only ever talks to this app: `/api/*` is proxied to [sijjel-api](../sijjel-api) on the same origin, so session cookies stay host-only and `SameSite=Strict`.

- **Platform site** (`localhost`): platform admins sign in, manage the discipline catalogue and the packages academies pay for, create academies and copy owner invitation links, and keep each academy's subscription.
  Anyone else who signs in there sees "Your academies": each academy where their membership is active, with their role and its address. Opening one (`/open/{slug}`) carries their session over with a one-time sign-in link (`/sign-in-link` on the academy host), since each academy keeps its own session cookie. Someone in exactly one academy goes straight into it.
- **Academy sites** (`{slug}.localhost`): invitees open their link, create an account or sign in, and land on the academy home. Riders see their plan, the lessons left this month and their bookings there, and book at `/book`.

The first HTML of every page already carries the academy accent colours, the theme (`sijjel_theme` cookie), `lang`/`dir` (`PARAGLIDE_LOCALE` cookie, else the academy's default language), and the link-preview tags.

Design system: https://claude.ai/artifact/HysWBDjQnrq5zDEoY1cZqj. Its tokens and component CSS live in `src/lib/styles`, and the Svelte components in `src/lib/ui`. In development, `/design` shows every component.

## Development

Requires Node 24 and a running API on port 8080 (see the sijjel-api README).

```sh
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 for the platform site and http://alfaris.localhost:5173 for an academy. Browsers resolve `*.localhost` to the loopback address without any hosts-file changes.

| Variable  | Default                 | Purpose                                      |
| --------- | ----------------------- | -------------------------------------------- |
| `API_URL` | `http://localhost:8080` | sijjel-api base URL, used only on the server |

All user-facing text lives in `messages/en.json` and `messages/ar.json`. API error codes map to `error_<code>` keys.

### Academy admin pages

An academy's active admins get Home, Horses and Settings in the navigation. Until opening hours, an arena and a school horse exist, the home page shows a setup checklist linking to:

- `/settings/hours`: weekly opening hours, session length, break and time zone, with a live preview of session times
- `/settings/booking-rules`, `/settings/arenas`, `/settings/closed-dates`, `/settings/disciplines`
- `/horses`, `/horses/new`, `/horses/{id}`: school horses, their level range and unavailable dates

Admins also get `/settings/plans` (lessons a month, monthly price, and optionally a discipline and the levels a plan is for) and `/members/invite`, which makes an invitation link to send on WhatsApp or show as a QR code (drawn by the `qrcode` package). When an hours change or a closure would hit existing bookings, the page lists them; closing days can cancel them in the same step.

Other visitors get a 403 page on these routes.

### Members and booking

- Admins and trainers get Members: `/members` (filter by riders, trainers or, for admins, unpaid this month, plus pending invitations) and `/members/{id}`, where admins edit the rider, mark this month paid, register an own horse and suspend or reactivate. Staff can cancel bookings there and book on the rider's behalf at `/members/{id}/book`, confirming past a monthly limit or an unpaid month.
- Staff book a whole month of fixed days at `/members/{id}/book-month` (this month, or next from the 20th): one time per weekday, pre-filled with the rider's usual times this month. Each time shows how many of its dates the rider can have, only the dates that won't be booked or go past the plan are listed, and the result comes back to the profile with a "Book another day" link for anything skipped. Nothing repeats; next month is booked again.
- Levels: the rider's page shows their level, any coming move or plan change and their level history to all staff. Staff move a rider up, or to any level of a taught discipline, today or from the 1st of next month, and pick a new plan when the current one doesn't fit. A plan change always starts on the 1st, and the rider form only offers plans that fit the rider.
- Riders get Book: `/book` shows a week of sessions with places left and suitable horses free, and books after a confirmation. Riders cancel from their home until the academy's cancellation cutoff.

### Planning board

Admins and trainers get Board: `/board?date&start` shows one session at a time, opening on the session in progress or the next one. Riders are grouped by arena, with the trainer named once per arena and riders without an arena under "Not placed". Tapping a rider opens a sheet with their recent rides and notes, the horses that can take them (the others greyed out with the reason), the arenas with places left, and a note on this ride. "Suggest horses" fills riders who have no horse, preferring the horse each rode recently, and never moves a horse someone picked. Past sessions only take notes.

Trainers can also teach groups within one arena: tap Select, tick riders and choose "Trainer…", or set one rider's trainer in their sheet. When an arena's riders have more than one trainer, they are listed under each trainer's name.

### Subscriptions

What academies pay sijjel for is a package; riders keep the word "plan".

- `/platform/packages`: platform admins add and edit packages (a rider limit, empty for unlimited, and a monthly price in EGP) and retire them.
- `/platform/academies` shows each academy's package, riders, status, paid until or months unpaid, and a Blocked chip. It lists the most months owed first and filters by status. Each row also says where the academy stands with its owner ("No invite sent", "Invite sent 3 days ago, not accepted yet", "Invite expired on 2 Nov", "Owner: Omar Said"), the owner's setup progress once they joined ("Setup: 2 of 4", "Set up on 3 Dec"), and offers "Send again" (a new link for the same person; the old one stops working) or "Invite owner". Each row links to `/platform/academies/{id}`, with an Owner card (who was invited, when, until when, "Send again" and "Cancel invite"), a Setup card, and where the admin picks the package (with "Free days to start with" and "Start the free days when setup is finished", ticked by default, until the academy has any entries; while they wait the academy shows "Trial waits for setup" and the page offers "Start the trial now"), marks a month paid (amount, InstaPay, cash or other, a note, and "Start from today" for an unpaid academy), gives free time, undoes the newest entry, and blocks or unblocks booking. The Overview's Package card chooses the package in place, and until there is one the Subscription tab shows only that form. Invite owner stays disabled until the academy has a package ("Choose a package above before inviting the owner."), and the New academy flow's owner step sends you back to choose one when the package was skipped.
- "End subscription", under Block booking, is for an academy that stops using sijjel. It confirms with what is owed now; once ended, the academy shows "Ended" (and "Ended on 29 Nov" in the list), the months stop counting, booking pauses as with a block, and what was owed stays visible to the platform admin only. Mark paid, free time, package changes and blocking are hidden; "Restart subscription" picks the package (the current one preselected) and starts today with a paid month or free days. Undo works on both.
- Academy admins see a banner on every page when the subscription is due soon, unpaid ("Unpaid: 2 months · EGP 3,000") or blocked, with how to pay. `/settings/subscription` shows their package, riders, status and the last 6 entries in the academy's own words: free time reads "Active" with "Next payment due on", the first entry "First month" and later free time "Extra time", under "Recent payments". Owners are never told about a trial: while the free days wait for setup, the page shows no status or date and no banner appears.
- When the subscription has ended, academy admins see "Your sijjel subscription has ended, so booking is paused. To start again, contact sijjel." with no amounts, and `/settings/subscription` says when it ended. With no package yet, that page says "Your package is being set up by sijjel."
- While booking is blocked or the subscription has ended, riders and trainers only see "Booking is paused at this academy. Please contact the academy.", and Book is disabled.
- Members and the invite page show "Riders: 47 of 50". At the limit the rider choice on the invite page is disabled.

### Session reminders

Staff get a bell in the app bar that opens `/reminders`, where they can turn on a "Time's up" notification for this phone. It arrives when a session they teach ends. On iPhone, sijjel has to be added to the home screen first, and the page explains how. The site ships a web app manifest (the academy's name and colour) and a service worker that only shows these notifications. Reminders need the API's VAPID keys. To try them on a real phone over HTTPS, see "Trying it on a phone" in the sijjel-api README.

### Cancellation notices

When the academy cancels a rider's session, by closing the date or by staff cancelling it, the rider gets a push notification, and their home shows the closure's reason ("Cancelled: Spring show"). Under the first session the academy cancelled, the home offers to turn notifications on (only while they are off on that phone, until "Not now", which is remembered on the device); they can also turn them on from the Notifications section on `/account`. On an iPhone in the browser, the offer sends them to `/account` for the home-screen how-to. After saving closed dates, `/settings/closed-dates` shows the message for the academy's WhatsApp group with a "Share on WhatsApp" link that lets staff pick the chat.

## Tests

```sh
npm run check
npm run lint
npx vitest --run
```

Vitest runs `*.svelte.test.ts` component tests in headless Chromium and the other `*.test.ts` files in Node.

The end-to-end suite builds the app, serves it on port 4173 and drives both hosts against a throwaway API and Postgres (compose project `sijjel-e2e`, `e2e/compose.yaml`). Postgres keeps its data in memory. The global setup removes any leftover stack, starts a fresh one with its own platform admin, and removes it again when the run ends, pass or fail, so your dev database is never touched.

```sh
(cd ../sijjel-api && docker compose --profile app build)
npx playwright test
```

The suite runs the `sijjel-api-api` image, so rebuild it after API changes; the academy setup tests need the API from Milestone 3 onwards, the booking test the API from Milestone 4, and the board test the API from Milestone 6 (trainer groups). Set `E2E_API_IMAGE` to use another image, and `E2E_API_PORT` (default 18080) if that port is taken.

## Container

```sh
(cd ../sijjel-api && docker compose --profile app up -d)
docker compose up -d --build
curl -s localhost:3000/healthz
```

The `web` service joins the API stack's `sijjel-api_default` network and listens on `127.0.0.1:3000`. The image runs as the `node` user and reports health from `/healthz`, which doesn't call the API.

Behind a TLS-terminating proxy, also set adapter-node's `PROTOCOL_HEADER=x-forwarded-proto` and `HOST_HEADER=x-forwarded-host`. Academy subdomains share one deployment, so don't set `ORIGIN`.
