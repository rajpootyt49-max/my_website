import express from 'express';
import crypto from 'node:crypto';
import { config, pricing } from './config.js';
import { calculateQuote } from './quote.js';
import { saveLead, listLeads } from './storage.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));

app.use('/api', (req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
  });
  next();
});

// Simple in-memory rate limit: max `limit` requests per IP per window.
function rateLimit({ windowMs, limit }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || now > entry.reset) {
      hits.set(key, { count: 1, reset: now + windowMs });
    } else if (++entry.count > limit) {
      res.set('Retry-After', Math.ceil((entry.reset - now) / 1000));
      return res.status(429).json({ ok: false, errors: ['Too many requests. Please try again in a few minutes.'] });
    }
    if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    next();
  };
}

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: config.brand, time: new Date().toISOString() });
});

app.get('/api/plans', (req, res) => {
  res.json({ ok: true, defaultTariff: pricing.defaultTariff, plans: pricing.plans });
});

app.post('/api/quote', rateLimit({ windowMs: 60_000, limit: 60 }), (req, res) => {
  const result = calculateQuote(req.body || {});
  res.status(result.ok ? 200 : 400).json(result);
});

const AREAS = ['Bahria Town', 'DHA', 'Saddar', 'Satellite Town', 'Gulraiz', 'Chaklala', 'Westridge', 'Peshawar Road', 'Islamabad', 'Other'];

app.post('/api/leads', rateLimit({ windowMs: 10 * 60_000, limit: 5 }), async (req, res, next) => {
  try {
    const body = req.body || {};
    // Honeypot field: real people never fill it, bots usually do.
    if (body.company) return res.json({ ok: true, id: 'ok' });

    const lead = {
      name: clean(body.name, 80),
      phone: clean(body.phone, 20).replace(/[\s-]/g, ''),
      area: clean(body.area, 40),
      plan: clean(body.plan, 10) || 'smart',
      monthlyBill: body.monthlyBill === '' || body.monthlyBill == null ? null : Number(body.monthlyBill),
      message: clean(body.message, 1000),
    };

    const errors = [];
    if (lead.name.length < 2) errors.push('Please enter your name.');
    if (!/^(\+92|0092|92|0)3\d{9}$/.test(lead.phone)) errors.push('Please enter a valid Pakistani mobile number, e.g. 0300 1234567.');
    if (!AREAS.includes(lead.area)) errors.push('Please choose your area.');
    if (!pricing.plans[lead.plan]) errors.push('Please choose a plan.');
    if (lead.monthlyBill !== null && (!Number.isFinite(lead.monthlyBill) || lead.monthlyBill < 0 || lead.monthlyBill > 2_000_000)) {
      errors.push('Monthly bill looks wrong.');
    }
    if (errors.length) return res.status(400).json({ ok: false, errors });

    const saved = await saveLead({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...lead,
    });

    if (config.leadWebhookUrl) {
      fetch(config.leadWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `New ${config.brand} lead: ${saved.name} (${saved.phone}), ${saved.area}, plan ${saved.plan}`, lead: saved }),
        signal: AbortSignal.timeout(4000),
      }).catch((err) => console.error('Lead webhook failed:', err.message));
    }

    res.status(201).json({ ok: true, id: saved.id });
  } catch (err) {
    next(err);
  }
});

function isAdmin(req) {
  const given = Buffer.from(String(req.get('x-admin-key') || ''));
  const expected = Buffer.from(config.adminKey);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

app.get('/api/admin/leads', rateLimit({ windowMs: 60_000, limit: 20 }), async (req, res, next) => {
  try {
    if (!isAdmin(req)) return res.status(401).json({ ok: false, errors: ['Wrong admin key.'] });
    const leads = await listLeads();
    res.json({ ok: true, count: leads.length, leads });
  } catch (err) {
    next(err);
  }
});

app.use('/api', (req, res) => res.status(404).json({ ok: false, errors: ['Not found.'] }));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, errors: ['Invalid JSON.'] });
  if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, errors: ['Request too large.'] });
  console.error(err);
  res.status(500).json({ ok: false, errors: ['Something went wrong. Please try WhatsApp instead.'] });
});

export default app;
