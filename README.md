# VARRIOS: Shops Under One Roof

AI-assisted multi-vendor fashion marketplace for Bangladesh (BDT, English / Bangla / Banglish).
The home page is a "Try the Look." runway: a 3D ring of six looks you can drag, swipe, scroll or
arrow-key through, tap to open, pin-by-pin, and add to the bag as a full outfit.

**All shops, products, prices and people shown are demo data** until you replace them.

## Run it

**Easiest:** install Node.js (the LTS version from https://nodejs.org), unzip this folder, then double-click
`START-WINDOWS.bat` (Windows) or `START-MAC-LINUX.command` (Mac/Linux). It installs on the first run, starts the
site and opens your browser. Keep the black window open while you use the site.

**Or by hand** (Node.js 18 or newer, nothing else):

```bash
npm install
npm start
```

Open http://localhost:3000

The terminal prints the exact address, normally http://localhost:3000. If that port is busy it uses the next one
(3001, 3002...), so always open the address it prints.

### If it does not open
- **"This site can't be reached":** the server is not running. Start it again and keep its window open.
- **"Page not found" or a page that is not VARRIOS:** another program is using that address. Open the address the VARRIOS window prints.
- **"node is not recognized" / "npm: command not found":** install Node.js (LTS), then close and reopen the window.
- **Wrong folder:** run the commands inside the folder that contains `package.json` and `server.js` (unzipping can create a folder inside a folder).
- Do not open `public/index.html` by double-clicking it; the site needs the server running.

Other commands: `npm test` (33 end-to-end checks), `npm run dev` (auto-restart),
`npm run reset` (wipe the demo database; it re-seeds on next start).

## Demo accounts

| Role     | Email                  | Password        |
|----------|------------------------|-----------------|
| Customer | customer@varrios.demo  | Customer@12345  |
| Seller   | seller@varrios.demo    | Seller@12345    |
| Admin    | admin@varrios.demo     | Admin@12345     |

Change or delete these before going public (edit `seed.js`, then `npm run reset`).

## What is in the box

- `server.js`: Express API (auth, catalogue, multi-vendor quote/checkout, seller and admin APIs, AI endpoints, payment webhook).
- `seed.js`: clearly labelled demo shops, products, looks and users.
- `public/`: no-build single-page site. `js/runway.js` is the `<runway-section>` element, `js/sizing.js` the size engine (shared by browser and server), `js/art.js` draws the illustrated garments and models.
- `data/db.json`: created on first start (a JSON file store; see "Going to production").
- `docs/schema.sql`: the target PostgreSQL / Supabase schema (pgvector, row-level security sketch) for the production migration.
- `test/`: end-to-end tests (each starts its own server on a temp database): `smoke.js` for the main flows, `payments-and-sellers.js` for webhook rules and seller onboarding.

## Configuration (`.env`, all optional)

Copy `.env.example` to `.env`.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000) |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Turns on image understanding for photo search and a written note from the AI stylist. Server-side only; the key is never sent to the browser. |
| `PAYMENT_WEBHOOK_SECRET` | Enables `/api/payments/webhook/<provider>`. Gateways must sign the raw body (HMAC-SHA256 hex in `x-signature`). Without it the endpoint answers 501 and online payments stay "awaiting payment". |
| `DATA_DIR` | Where `db.json` is stored (default `./data`) |
| `TRUST_PROXY` | Reverse-proxy hops in front of the app (default 0). Set 1 on Render/Railway/Fly so rate limits count each visitor. |

## Using your own model photos

The runway ships with illustrated figures so it works with no assets. To use real cut-out photos,
add transparent PNGs (about 9:16) to `public/img/looks/` and set `image: '/img/looks/eid.png'` on each
entry in `LOOKS` in `seed.js`, then run `npm run reset`. The pins, panel and cart wiring need no other change.

## Going to production

1. **Database.** The JSON store is fine for a demo or a single small instance. For production, run `docs/schema.sql` on PostgreSQL/Supabase and port the small `db` access layer in `server.js` to it.
2. **Hosting.** Any Node host (Render, Railway, Fly.io, a VPS behind nginx). Use HTTPS, persistent disk for `data/` and `uploads/` (or move uploads to object storage).
3. **Payments.** Create sandbox merchant accounts, add a provider adapter that initiates payment and verifies it server-side, then point the gateway's IPN/webhook at `/api/payments/webhook/<provider>` with the shared secret. Orders are only ever marked paid by that verified webhook (or by an admin).
4. **Couriers.** Seller orders carry shipment records (courier, tracking id, status). Add Pathao / REDX / Steadfast API calls where an order moves to "shipped" and poll or receive their status webhooks.
5. **Search by photo at scale.** Add image embeddings and pgvector as sketched in `docs/schema.sql`.

## Hosting with Netlify (front end) + Render (server)

Netlify serves static files and short serverless functions; it cannot run this Express server or keep
`data/db.json`. So: the **server** runs on a Node host (Render below), and **Netlify** serves `public/` and
forwards `/api/*` and `/uploads/*` to the server.

1. Put this folder in a GitHub repository (the `.gitignore` already skips `node_modules` and local data).
2. Render > New > Web Service > pick the repo. Build command `npm install`, start command `npm start`, Free instance.
   Environment: `TRUST_PROXY=1`. Wait for "Live", then note the address (`https://xxxx.onrender.com`).
3. Edit `public/_redirects`: replace `YOUR-APP.onrender.com` with that address (twice). Commit.
4. Netlify > Add new site > Import from Git > the same repo. Build command: empty. Publish directory: `public`.
5. Open the Netlify address; the site should load and the catalogue should appear.

Free-tier caveats: Render's free disk is wiped when the service sleeps (after 15 idle minutes), restarts or
redeploys, and waking takes about a minute. Demo data re-seeds, but new accounts and orders are lost. For real
users, use a paid Render disk or move to PostgreSQL (`docs/schema.sql`). Rate limiting behind Netlify may see
Netlify's address rather than each visitor's, so for a public launch prefer serving the site from the Render
address or a custom domain pointed at it.

## Third-party checklist

- [ ] OpenAI API key (optional)
- [ ] bKash / Nagad / Rocket / SSLCommerz / ShurjoPay merchant + sandbox credentials
- [ ] Pathao / REDX / Steadfast API credentials
- [ ] SMS / email provider for notifications
- [ ] Supabase or PostgreSQL instance
- [ ] Domain + HTTPS

## Status report

### A. Fully implemented and tested
Tested by `npm test` (33 checks) and a scripted browser pass (desktop and phone, runway, bag, checkout, AI pages, seller and admin dashboards) with no console errors.

- Runway hero (ring carousel, drag/swipe/wheel/keyboard, autoplay, look popup with pins, "In this look" panel, size pickers, full-look add)
- Registration and login (scrypt hashes, 30-day session tokens), role-based access (customer / seller / admin), wrong-role requests refused
- Catalogue: search with autocomplete and Banglish synonyms, filters, sorting, product page with seller-specific size chart, stock, reviews, wishlist
- Multi-vendor bag and checkout: one delivery charge, orders split per seller, stock checked and decremented, restored on cancel, look-bundle discount enforced on the server
- Cash on Delivery orders end to end; seller fulfilment steps enforced in order and limited to the owning shop
- Online payment safety: an order is never marked paid by the browser. The webhook rejects bad signatures, wrong amounts, replays, late "failed" events on paid orders, and cancelled orders, and refuses to run without a secret
- Seller onboarding (apply as a customer, shop stays hidden while pending, only an admin can approve or suspend)
- Seller portal: dashboard, products (admin moderation), stock, orders, secure image upload (type and magic-byte checked)
- Admin portal: overview, shops, product moderation, orders, manual payment verification, fees/commission/discount settings, audit log, AI usage log
- Size recommendation engine (compares saved measurements with each seller's own chart, shows confidence, reasons and missing information)
- Budget engine (real outfit combinations within budget, delivery included)
- Chat assistant in English / Bangla / Banglish for outfits, size, pairing, product search and the customer's own orders
- Security basics: rate limiting, CSP and security headers, input validation, no keys in browser code

### B. Implemented, awaiting credentials
- OpenAI image understanding for photo search, and the AI stylist's written note (`OPENAI_API_KEY`). The code path exists but has **not** been run against the live API.
- Gateway webhook receiver (`PAYMENT_WEBHOOK_SECRET`). The receiving rules are tested with signed test requests; no real gateway has been connected, so the exact payload field names of each provider still need mapping.

### C. Simulated or demo
- All shops, products, reviews and prices are demo data.
- Models and garments are illustrated SVG drawings, not photographs.
- Photo search without an OpenAI key matches **colours and garment type** from the uploaded image against real catalogue items. It is not embedding-based visual similarity.
- AI stylist, size, budget and chat run as **local rules over live stock** unless a key is set. They return real catalogue items only, and say they are in local mode.
- "Same-day eligible" uses a configurable nearby-areas list, not live courier capacity.

### D. Not yet implemented
- Real payment gateway adapters (bKash, Nagad, Rocket, SSLCommerz, ShurjoPay) that initiate and verify a payment
- Courier API integrations and live tracking updates
- Image embeddings and pgvector search
- POS synchronisation for physical stores (manual stock only; the site does not claim otherwise)
- Email / SMS / push notifications
- PostgreSQL / Supabase runtime (schema is provided; the app runs on the JSON store)
- Refund workflow, coupons and promotions manager, Bangla interface toggle, newsletter sending, customer-support inbox
- Seller document upload and bank verification (the application form takes text fields only; the admin reviews them by hand)

## Privacy

Photos used for search and the stylist are read in the browser (colours only) and are not stored. Only if the
customer ticks consent **and** an OpenAI key is configured is the image sent to the server and forwarded to
OpenAI for that single request; it is not saved. Uploaded product images (sellers only) are stored in `uploads/`. See the in-app Privacy and Terms pages, and replace them
with reviewed legal text before launch.
