# The Rolling Tavern

A monthly D&D meetup, not another social network. Guests choose a one-shot and save a seat without an account. Trusted staff prepare gatherings, publish the current quest board, and manage private guest lists.

Plain React + Vite + TypeScript, with PocketBase **0.40.6** owning authentication, validation, uploads, publication and reservations. One Docker image serves the built website and API. All illustrations are original local SVGs; no remote fonts, images, analytics, or runtime asset services.

## Try the synthetic demo

Requires Node 22.12+ (or Node 24 LTS), npm, `curl` and `unzip` on macOS/Linux.

```sh
npm ci
npm run build
npm run demo
```

Open <http://127.0.0.1:8090> or <http://127.0.0.1:8090/admin>.

**Demo staff:** `innkeeper` / `DemoOnly!Tavern2027`

The demo has four fictional adventures, fictional hosts, and clearly synthetic bookings using `example.invalid` emails. It uses **only `.local/demo_data`**, displays a demo banner, and never seeds the production Docker image. Edits and reservations persist between demo runs. Stop the process before deleting that specific disposable directory to reset the demo. Do not copy demo data or credentials into a real deployment.

## Local development

```sh
npm ci
# Terminal 1: empty real-development dataset, not the demo
TAVERN_STAFF_USER=yourname TAVERN_STAFF_PASSWORD='choose-a-unique-strong-password' npm run backend
# Terminal 2: Vite with API proxy to PocketBase
npm run dev
```

Open Vite's printed URL (normally <http://127.0.0.1:5173>). `/admin` uses the ordinary `staff` auth collection, **not PocketBase superusers**. Both admins and GMs have the same trusted staff permissions. No public registration, email login, password reset mail, mail delivery, or guest accounts are offered.

The launcher downloads the pinned PocketBase release for the local architecture and verifies its SHA-256 against the release checksums. Set `POCKETBASE_BIN` to an existing matching binary for offline development. Development data lives in `.local/dev_data`. Rebuild to use the PocketBase-served static site; Vite changes are live. All `.local`, database, secret, and build files are ignored.

### Staff workflow

The public board and staff interface start in Hungarian. The Magyar / English switch is shared between both pages and remembered in the browser. Staff can enter Hungarian and optional English for the welcome, event and adventure copy. Fallback is per field: an empty English field shows the Hungarian text even on the English board; existing English-only copy remains available in both languages until staff adds Hungarian. Dates and booking records are shared, not translated or duplicated.

Each adventure can also have optional comma-separated keywords in Hungarian and English. They appear as tags on the public card, with the same language fallback as the adventure copy. Leave both fields blank to hide tags.

1. Sign in at `/admin`. Create a gathering with a date, local time/timezone and venue.
2. Add 4–5 adventures (or another sensible number), usually 5–6 seats each. Set GM, game type, intro, experience guidance, details, illustration/upload and ordering.
3. Save edits, then publish. Publishing replaces the previous public gathering **in one transaction**; its tables and rosters remain available to staff.
4. The welcome board has formatting tools, Markdown editing and a live formatted preview. Supported formatting includes headings, bold, emphasis, lists and HTTP(S) links. Raw HTML, remote images, unsafe URLs and embedded content are not rendered. The optional Facebook link must be an HTTPS Facebook URL.
5. View private rosters, including nickname, optional real name and email. Staff can cancel with confirmation. Guests can cancel a seat at a published table using the email they booked with, even when the table is full. Both paths delete the active booking and immediately free the seat. No confirmation email is sent.

Existing events show their saved details as read-only text. Choose **Edit details** to open the form, then **Save details** to return to the updated summary. New drafts show their fields immediately. Save event details before publishing; publish acts on saved data. Editing a currently published event/table updates the public board immediately. Use a new draft for next month. Capacity cannot be reduced below current reservations. Staff can choose a local house illustration or upload a JPEG, PNG or WebP of up to 5 MB; uploaded files stay private while a gathering is unpublished.

## Run locally with Docker

On `main`, `docker-compose.yaml` builds and runs the app at <http://127.0.0.1:8090>. It binds only to localhost. The `master` and `golya-tavern` branches carry their own server configuration; do not use `main` for the public deployment.

```sh
cp .env.example .env
chmod 600 .env
# Fill both TAVERN_STAFF_USER and TAVERN_STAFF_PASSWORD (at least 12 chars).
docker compose up -d --build
docker compose logs --tail=30 tavern
curl --fail http://127.0.0.1:8090/api/health
```

The first boot creates one ordinary staff account **only if there are no staff accounts**. Remove the two credential values from `.env`, then run `docker compose up -d --force-recreate` to remove them from the container environment. Existing account passwords are never overwritten by bootstrap variables. Starting without bootstrap credentials is allowed but leaves staff access unconfigured until a restart with both values. Partial/short bootstrap credentials fail explicitly.

The runtime runs as UID/GID `10001` and stores databases, uploads and PocketBase settings in the `tavern_data` named volume. `docker compose down` keeps this volume; `docker compose down -v` deletes it.

### Additional staff, password recovery, superuser maintenance

Run `./create-organizer.sh username` from the Docker checkout to create an organizer or reset an existing organizer's password. With no argument it prompts for the username. It prints a cryptographically generated 24-character alphanumeric password only after saving the account; store and share it securely. Username matching is case-insensitive. The command runs locally inside the running `tavern` container, needs Docker access, and creates ordinary staff accounts, not superusers. Rebuild the image before using the script for the first time so the organizer CLI is included. Resetting a password invalidates existing staff sessions.

No superuser is needed for routine work or the first staff bootstrap. For later account administration:

1. Create a separate maintenance superuser with `docker compose exec tavern pocketbase superuser upsert maintainer@example.com 'a-separate-strong-password' --dir=/app/pb_data`.
2. Open <http://127.0.0.1:8090/_/> locally and sign in as the maintenance superuser.
3. Create/edit records in `staff` to add GMs or reset passwords (unique username; email is not required). Delete an account to revoke it; changing its password invalidates existing tokens. Staff tokens last eight hours and are stored only in the current browser tab's session storage. Sign out on shared devices.

Never use superusers for `/admin`; those endpoints deliberately accept only `staff`. Keep the maintenance dashboard private. Do not edit event, table or booking records through the PocketBase dashboard: use the application so its transactional validations run. The database also guards unique emails, one published gathering, insert capacity, matching published booking targets, and reductions below occupancy.

### Backups and recovery

Treat guest emails, real names, and unpublished uploads as private data. Back up the **whole `pb_data` directory**, keep encrypted copies, and limit access.

For a consistent small-installation backup, stop writes while copying:

```sh
mkdir -p backups
chmod 700 backups
docker compose stop tavern
docker compose cp tavern:/app/pb_data "./backups/pb_data-$(date +%Y%m%d-%H%M%S)"
docker compose start tavern
```

Include `.env` only in a separate secret-management backup if needed, not in Git. Retain the application revision/image and PocketBase version with each backup. A database-only live copy can omit SQLite WAL changes and uploads; do not do that.

To restore, stop the service and use a **new empty Docker volume** so stale database/WAL/upload files cannot mix with the backup. Point `tavern_data` at that new volume in a temporary Compose override, create (but do not start) the container, then `docker compose cp ./backups/pb_data-TIMESTAMP/. tavern:/app/pb_data/`. Fix ownership to `10001:10001` with a one-off root helper if necessary, start with the matching application/PocketBase version, and verify staff login, rosters and an uploaded image. Keep the original volume until recovery is verified. Back up before any upgrade; migrations are forward-only for this V1 and rollback means restoring a matched data/image backup.

## Correctness and privacy

Collections are locked to both guests and ordinary staff through PocketBase's generic record API; staff authenticate normally but use custom, allowlisted endpoints. Each public card always shows its introduction, keywords and description; its registration button expands the form and active player nicknames. Even full tables can be expanded to see the player list. Public cards never expose booking IDs, email fields, real-name fields, or raw booking records. Guests are told to choose a nickname they are comfortable sharing; email addresses are not allowed in nicknames. Cancelled reservations and unpublished gatherings are excluded. Protected uploads are served only for the published event (or an authenticated staff request), with no-store caching. Information already seen while a gathering is public cannot be recalled after unpublishing.

Booking checks, normalized email lookup, capacity check and insert share PocketBase's serialized write transaction. Email identity is `trim().toLowerCase()` (no provider-specific dot or plus rewriting). A unique `(event, email COLLATE NOCASE)` index backs up the check. Cancellation physically deletes the active booking, so rebooking is possible; the same email may reserve again at a different gathering. Publication and capacity edits also use write transactions, with SQL constraints/triggers as additional guards. Nicknames and availability refresh when registration opens, after reservation attempts, and every 30 seconds in visible guest tabs; the booking endpoint is always authoritative.

This is reservation management, **not attendance verification**. Anyone who knows a guest's booking email and table can cancel that seat; matching the address does not prove inbox ownership. Guest cancellations are limited to six attempts per minute per client IP and do not return private booking data. There are no payments, waitlists, or transactional emails. There is one shared trusted staff role, no per-GM isolation, and no booking cancellation audit history. Accessibility includes semantic forms/labels, inline error/status announcements, keyboard controls, visible focus, reduced-motion support, responsive layouts and no modal booking trap; a formal assistive-technology audit is not claimed.

## Verification

```sh
npm run build
npm test
npm run test:browser
npm run test:docker
```

`npm test` launches real PocketBase with unique disposable data directories and ports. It checks last-seat concurrency (six contenders, one winner), simultaneous normalized duplicates across tables, capacity edits, cancellation/rebooking, draft/roster/file privacy, collection access, safe links, publication switching and persistence through process restart.

Automatic PocketBase setup-browser launches are enabled only in development mode (`--dev`, used by `npm run backend` and `npm run demo`). Test fixtures and Docker runs do not launch the setup browser.

Browser verification uses Playwright with installed Google Chrome (`channel: chrome`); install Chrome or adapt the launch channel for another supported local browser. It exercises desktop/phone/narrow-panel layouts, assets, inline details, full state, login, draft/table authoring, rich-text safety, publication, booking confirmation/duplicates, cancellation, logout and failed-network messaging against a separate synthetic test instance. Screenshots go to `test-results/screenshots`, or `TAVERN_SCREENSHOT_DIR` if set.

Docker verification builds the image, exercises a non-root container, and recreates it with the same test volume to verify roster and image persistence. It removes only its own test container and volume.
