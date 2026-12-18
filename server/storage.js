import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Leads are stored as JSON on disk. Locally this is ./data/leads.json.
// On Vercel the disk is temporary (/tmp), so set LEAD_WEBHOOK_URL to also
// receive every lead somewhere permanent (see README).
const dataDir = process.env.DATA_DIR || (process.env.VERCEL ? path.join(os.tmpdir(), 'noorgrid') : path.resolve('data'));
const file = path.join(dataDir, 'leads.json');

let queue = Promise.resolve();

async function readAll() {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export function listLeads() {
  return readAll();
}

// Writes are queued so two requests at once cannot overwrite each other.
export function saveLead(lead) {
  const job = queue.then(async () => {
    await fs.mkdir(dataDir, { recursive: true });
    const leads = await readAll();
    leads.unshift(lead);
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(leads, null, 2));
    await fs.rename(tmp, file);
    return lead;
  });
  queue = job.catch(() => {});
  return job;
}
