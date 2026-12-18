# NoorGrid – 3D solar subscription website

**Business idea:** NoorGrid is a *Solar-as-a-Service* startup for Rawalpindi & Islamabad.
Homes get solar panels and a smart battery for **PKR 0 upfront** and pay one fixed monthly fee.
This keeps the lights on during load-shedding and cuts the electricity bill. Extra power earns credit through net metering.

## What's inside

| Part | Technology | What it does |
|---|---|---|
| Frontend | Vite + Three.js | 3D particles change shape on scroll: sun → solar panels → house → battery. They react to the mouse. |
| Backend | Node.js + Express | Savings calculator API, lead/contact form API, password-protected admin page |
| SEO | HTML meta, Open Graph, JSON-LD | LocalBusiness + FAQ structured data, sitemap.xml, robots.txt, canonical URL, share image |
| Hosting | Vercel | Static site + serverless API (`api/index.js`) |

Other built-in features:
- Works on phones and laptops. Phones get fewer particles.
- Respects "reduced motion": the 3D stays still and the loading screen is skipped.
- If WebGL is not supported, a simple CSS sun is shown instead.
- All text is normal HTML, so Google can read it.
- WhatsApp buttons with a ready-made message.
- The lead form has spam protection (a hidden honeypot field and a rate limit).

### API

| Method | URL | Purpose |
|---|---|---|
| GET | `/api/health` | Checks that the server is running |
| GET | `/api/plans` | Lists the plans and prices |
| POST | `/api/quote` | `{ bill, tariff, plan }` → system size, monthly fee, savings |
| POST | `/api/leads` | `{ name, phone, area, plan, monthlyBill, message }` → saves a lead |
| GET | `/api/admin/leads` | Header `x-admin-key: <ADMIN_KEY>` → all leads (used by `/admin`) |

## Run on your computer

```bash
npm install
```

```bash
npm run dev
```

Open the link it prints (usually http://localhost:5173). The site and the API run together.

Other commands:

```bash
npm test          # backend tests
npm run build     # production build into dist/
npm start         # serve dist/ + API on http://localhost:3000
```

Leads are saved in `data/leads.json`. To see them, open `/admin` and enter your `ADMIN_KEY`.

## Settings (change before going live!)

Copy `.env.example` to `.env`, or add these values in Vercel → Project → Settings → Environment Variables:

| Variable | Example | Meaning |
|---|---|---|
| `WHATSAPP_NUMBER` | `923001234567` | **Your** WhatsApp number (the current one is a placeholder) |
| `SITE_URL` | `https://noorgrid.pk` | Your real domain (used for SEO). On Vercel the default domain is filled in automatically. |
| `ADMIN_KEY` | a long secret | Password for `/admin` |
| `LEAD_WEBHOOK_URL` | optional | Every new lead is also sent here (Slack, Discord, Zapier, Google Sheets script) |

Prices and plans are set in `server/config.js`. Text and SEO content are in `index.html`.

> **Note for Vercel:** Vercel's disk is temporary, so leads in `/admin` can disappear after a while.
> For permanent storage, set `LEAD_WEBHOOK_URL` (for example to a Google Sheets Apps Script),
> or connect a database (Vercel Marketplace → Neon / Upstash).

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. On vercel.com, choose **Add New → Project** and import the repository.
3. Vercel reads `vercel.json` by itself. Add the environment variables above, then click **Deploy**.
4. After the first deploy, submit `https://your-domain/sitemap.xml` in Google Search Console.
