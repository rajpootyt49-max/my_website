// Central business settings. Change these in one place (or via environment variables).
export const config = {
  brand: 'NoorGrid',
  city: 'Rawalpindi',
  // WhatsApp number in international format, digits only (92 = Pakistan).
  whatsapp: process.env.WHATSAPP_NUMBER || '923001234567',
  // Public site URL, used for SEO (canonical, sitemap, Open Graph).
  siteUrl: (process.env.SITE_URL || 'https://noorgrid.vercel.app').replace(/\/$/, ''),
  // Password for the /admin page that lists leads. Set ADMIN_KEY in production!
  adminKey: process.env.ADMIN_KEY || 'change-me',
  // Optional: forward every new lead to a webhook (Slack, Discord, Google Apps Script, Zapier…).
  leadWebhookUrl: process.env.LEAD_WEBHOOK_URL || '',
};

// Pricing model used by the savings calculator (estimates, PKR).
export const pricing = {
  defaultTariff: 62, // average grid price per unit (kWh) for a typical home
  unitsPerKwMonth: 120, // ~4.2 peak sun hours in Rawalpindi × 30 days × losses
  minKw: 3,
  maxKw: 25,
  plans: {
    basic: { name: 'Noor Basic', perKw: 4200, battery: 0, backupHours: 0 },
    smart: { name: 'Noor Smart', perKw: 4200, battery: 6500, backupHours: 6 },
    max: { name: 'Noor Max', perKw: 4200, battery: 11500, backupHours: 12 },
  },
};
