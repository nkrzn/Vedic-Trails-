// Receives an enquiry from the website and sends it to an email inbox and to the Notion leads database.
// Keys live only in the host's settings (Cloudflare: Settings > Variables and Secrets), never in this folder:
//   RESEND_API_KEY, LEAD_TO (the inbox), NOTION_TOKEN, NOTION_LEADS (the database's data source id), optional LEAD_FROM
// With no keys set it answers { saved: false } and the website carries on with WhatsApp alone.
const FIELDS = [['name', 'Name', 80], ['phone', 'Phone', 30], ['yatra', 'Yatra', 120], ['when', 'Travel dates', 120], ['pax', 'Travellers', 30], ['hotels', 'Hotels', 30], ['city', 'Travelling from', 80],
  ['budget', 'Budget per person', 40], ['notes', 'Notes', 1500], ['sankalpa', 'Sankalpa', 300], ['from', 'Found us through', 160], ['ref', 'Reference', 20]];

export function read(body) {
  const lead = {};
  for (const [key, , max] of FIELDS) lead[key] = String(body?.[key] ?? '').replace(key === 'notes' ? /[^\S\n]+/g : /\s+/g, ' ').trim().slice(0, max);
  if (!lead.name || lead.phone.replace(/\D/g, '').length < 7) return null;
  return lead;
}
const post = async (url, key, body, extra = {}) => {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`); // never log the enquiry itself
};
const email = (lead, env) => post('https://api.resend.com/emails', env.RESEND_API_KEY, {
  from: env.LEAD_FROM || 'Vedic Trails website <onboarding@resend.dev>', to: [env.LEAD_TO],
  subject: `New enquiry: ${lead.yatra || 'Vedic Trails'}, ${lead.name}`,
  text: FIELDS.filter(([k]) => lead[k]).map(([k, label]) => `${label}: ${lead[k]}`).join('\n') + `\n\nReply on WhatsApp: https://wa.me/${lead.phone.replace(/\D/g, '').replace(/^0+/, '').replace(/^(\d{10})$/, '91$1')}`
});
const notion = (lead, env) => {
  const properties = { Name: { title: [{ text: { content: lead.name } }] }, Phone: { phone_number: lead.phone }, Stage: { select: { name: 'New Inquiry' } } };
  for (const [k, label] of FIELDS.slice(2)) if (lead[k]) properties[label] = { rich_text: [{ text: { content: lead[k] } }] };
  return post('https://api.notion.com/v1/pages', env.NOTION_TOKEN, { parent: { type: 'data_source_id', data_source_id: env.NOTION_LEADS }, properties }, { 'Notion-Version': '2025-09-03' });
};

// One set of rules for both hosts: returns [status, saved]
export async function take({ method, origin, host, length, body }, env) {
  if (method !== 'POST') return [405, false];
  let from = ''; try { from = new URL(origin).host; } catch {}
  if (from !== host || Number(length || 0) > 8000) return [403, false]; // only our own pages
  if (body?.website) return [200, true]; // a hidden box that only robots fill in
  const lead = read(body); if (!lead) return [400, false];
  const jobs = [];
  if (env.RESEND_API_KEY && env.LEAD_TO) jobs.push(email(lead, env));
  if (env.NOTION_TOKEN && env.NOTION_LEADS) jobs.push(notion(lead, env));
  const done = await Promise.allSettled(jobs);
  done.filter(d => d.status === 'rejected').forEach(d => console.error('lead', lead.ref, d.reason.message));
  return [200, done.some(d => d.status === 'fulfilled')];
}

// Vercel. On Cloudflare, cloudflare/worker.js calls take() instead.
export default async function handler(req, res) {
  const [status, saved] = await take({ method: req.method, origin: req.headers.origin, host: req.headers.host, length: req.headers['content-length'], body: req.body }, process.env);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ saved });
}
