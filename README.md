# Silent Closet

A private, discretion-first styling-access tool for small independent ethnic-wear boutiques — the quiet step *before* markdown.

Boutique owners log slow-moving pieces, invite trusted regular clients through private links, hand-match pieces to their requests, and track fittings, handovers, cleaning cycles and deposits. A transparent advisor compares what each piece has earned privately with what a clearance sale would bring. Clients never browse a public catalogue, and the word "rental" never appears on their side.

## Run it

Requires **Node.js 22.13+** (uses the built-in `node:sqlite`; no native build step).

```bash
npm install
npm run build     # build the web app into dist/
npm start         # http://localhost:3001
```

For development with hot reload: `npm run dev` (web on http://localhost:5173, API on :3001).

On first start, a demo boutique is loaded automatically:

| | |
|---|---|
| Boutique studio | `/login` — `demo@silentcloset.in` / `silentcloset` |
| Client's private room | `/p/demo-tara` — PIN `2580` |

Reset the demo at any time with `npm run seed` (stop the server first). Set `SEED_DEMO=false` to start with an empty database and hide the demo credentials. Data lives in `server/data/` (SQLite database and uploaded photos); set `DATA_DIR` to put it elsewhere, and `PUBLIC_URL` so invite links use your real domain.

## Deploy on Railway

The repo includes [`railway.json`](railway.json), which sets the build and start commands, a health check at `/api/health`, and restart-on-failure. All data is kept in a SQLite file and an uploads folder, so the service **must have a volume**; without one, every redeploy starts from an empty database.

1. Push the project to GitHub, then in Railway choose **New Project → Deploy from GitHub repo**.
2. Open the service, then **Settings → Volumes → Add volume**, mount path `/data`.
3. Under **Variables**, add:

   | Variable | Value | Why |
   |---|---|---|
   | `DATA_DIR` | `/data` | Keeps the database and photos on the volume |
   | `PUBLIC_URL` | `https://<your-app>.up.railway.app` (or your custom domain) | Client invite links point to the live site |
   | `SEED_DEMO` | `false` | Optional. Starts empty and hides the demo logins; leave it unset to show the demo boutique |

4. Under **Settings → Networking**, click **Generate Domain**, then redeploy.

Leave `PORT` and `NODE_ENV` unset: Railway provides the port, and login cookies are marked secure automatically over HTTPS. Keep it to one replica, because SQLite on a volume can't be shared between instances. To reset the demo data, delete `silent-closet.db` from the volume, or redeploy with a new volume.

## What's in it

**Boutique studio** (`/studio`)
- **Today** — what needs you (requests to curate, hand-backs, deposits to settle, pieces needing a markdown decision), upcoming fittings and handovers, value recovered.
- **Private edit** — intake of slow-moving pieces (photos resized in the browser, measurements, retail price, weeks unsold). Fee is suggested at 15% of retail (survey: 10–20% felt fair).
- **Rent-or-markdown advisor** — rule-based and explained in plain words: *Beyond markdown*, *Strong candidate*, *Give it time*, *Cooling off*, *Markdown territory*, *Fee too low*. Includes a recovery projection against the one-time markdown value.
- **Clients** — invite-only list; each client gets a private link plus a ready-to-send WhatsApp message. Private notes, measurements, and the discretion preferences she sets herself.
- **Requests & matching** — candidates ranked by fit, category, budget, colour and date availability, with the reasons shown. The owner picks up to four, adds a personal note and sends. Nothing is auto-published.
- **Bookings** — fitting → handover → occasion → hand-back → deposit settlement. Handover is blocked until the piece has a logged professional clean, and returned pieces go to the cleaner automatically.
- **Schedule**, **Care & cleaning** log (seal references, turnaround, cost), **Impact** (recovered vs markdown, uptake funnel, acceptance rate, why clients passed, CSV export for the pilot write-up), and **Settings** (markdown %, fee %, deposit %, cleaning partner and cost).

**Client's private room** (`/p/:token` → `/salon`)
- 4-digit PIN on first visit. No sign-up page, no public profile.
- Ask privately in a 4-step flow: occasion, look, fit and budget, review.
- See only the pieces set aside for her, with the owner's note, the fee and refundable deposit, and the date and partner of the last professional clean.
- Reserve with a fitting at the boutique or at home, or pass with a reason.
- My occasions, updates, privacy controls (plain packaging, never feature me, vague messages, contact window), PIN change, and erasing her own history.

## Structure

```
server/   Express API + SQLite (app.js routes, lib.js matching & advisor, seed.js demo data)
client/   React + TypeScript + Tailwind (studio/, salon/, pages/, components/)
designs/  Original UI explorations used as the visual reference
project_info/  Idea, survey responses, competitor scan, outreach tracker
```

Payments are settled in person at handover (UPI or cash), and messaging goes through WhatsApp click-to-chat links. Both are deliberate choices for a small-boutique pilot, so there are no payment-gateway or SMS costs.
