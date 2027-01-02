// Cloudflare: runs only for /api/ addresses. Every page and picture is served as a plain file, free and without a cap.
import { take } from '../api/lead.js';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/lead') return env.ASSETS.fetch(request);
    let body = null;
    if (request.method === 'POST') { const text = (await request.text()).slice(0, 8001); if (text.length <= 8000) try { body = JSON.parse(text); } catch {} }
    const [status, saved] = await take({ method: request.method, origin: request.headers.get('origin'), host: url.host, length: request.headers.get('content-length'), body }, env);
    return Response.json({ saved }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
};
