#!/usr/bin/env node
// Turns the pages in this folder into the website in dist/. Vercel runs it on every publish.
//   node build.mjs            build
//   node build.mjs --config   also write the old-address redirects into vercel.json
// Words and prices live in the pages, yatras.csv and content/. Addresses, titles, keywords: content/yatras.txt.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const rd = f => fs.readFileSync(f, 'utf8'), site = JSON.parse(rd('content/site.json')), D = site.domain;
const esc = s => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&rsquo;/g, '’').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&nbsp;/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const fail = m => { console.error('BUILD STOPPED: ' + m); process.exit(1); };
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const grab = (s, re) => { const m = s.match(re); return m ? m[1].trim() : ''; };

// ── What we know about each yatra ─────────────────────────────
const [head, ...rows] = rd('yatras.csv').trim().split('\n').map(l => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1] ?? m[2]).replace(/""/g, '"')));
const Y = {}; rows.forEach(r => { if (r.length !== head.length) fail('yatras.csv: wrong number of columns for ' + r[0]); Y[r[0]] = Object.fromEntries(head.map((h, i) => [h, r[i]])); });
for (const l of rd('content/yatras.txt').split('\n')) {
  if (!l.trim() || l[0] === '#') continue;
  const [slug, url, title, kw, more, lead] = l.split(' | '); if (!Y[slug] || !lead) fail('content/yatras.txt: ' + l.slice(0, 60));
  Object.assign(Y[slug], { slug, url, title, kw, more, lead });
}
const J = JSON.parse(grab(rd('journeys.html'), /const J=(\[.*?\]);\n/));
for (const j of J) if (Y[j.id]) Y[j.id].j = j;
for (const y of Object.values(Y)) {
  if (!y.url || !y.j) fail('no address or card for ' + y.slug);
  y.s = rd(`tour-${y.slug}.html`); [y.n, y.d] = y.duration.match(/\d+/g).map(Number);
  y.photo = grab(y.s, /class="hero-photo" src="([^"?]+)/); y.alt = grab(y.s, /class="hero-photo"[^>]*? alt="([^"]*)"/);
  y.season = plain(grab(y.s, /Best Season<\/div>\s*<div[^>]*>([^<]*)/));
  y.hotel = Object.fromEntries([...y.s.matchAll(/value="(\w+)" data-price[\s\S]*?level-text">([^<]*)/g)].map(m => [m[1], plain(m[2])]));
  y.meals = plain(grab(y.s, /<li>((?:Daily b|B)reakfast[^<]*)<\/li>/));
  y.days = [...y.s.matchAll(/class="day-title">([\s\S]*?)<\/h3>/g)].map(m => plain(m[1]));
  y.hard = plain(grab(y.s, /Difficulty<\/div>\s*<div[^>]*>([^<]*)/)).replace('*', '');
  y.desc = `${y.lead} ${y.n} nights from ${inr(y.from_price_inr)} per person on twin sharing. Made for your dates.`;
}
const by = Object.values(Y);

// ── Addresses ─────────────────────────────────────────────────
const guides = fs.readdirSync('content/guides').filter(f => f.endsWith('.html')).map(f => {
  const src = rd('content/guides/' + f), m = Object.fromEntries([...src.matchAll(/<!-- (\w+): ([\s\S]*?) -->/g)].map(x => [x[1], x[2]]));
  return { ...m, file: f, url: `${m.kind}/${f.slice(0, -5)}`, body: src.replace(/<!-- \w+: [\s\S]*?-->\n/g, ''), y: m.yatras.split(',').map(x => x.trim()) };
});
const landing = JSON.parse(rd('content/landing.json'));
const files = fs.readdirSync('.').filter(f => f.endsWith('.html'));
const R = { index: '' }; for (const f of files) { const k = f.slice(0, -5); R[k] ??= k.startsWith('tour-') ? Y[k.slice(5)]?.url ?? fail('no yatra for ' + f) : k; }
for (const h of ['guides', 'circuits', 'festivals']) R[h] = h;
const names = Object.keys(R).sort((a, b) => b.length - a.length).map(k => k.replace(/[-]/g, '\\-')).join('|');
// Every link to a page, in the HTML or in a script, becomes the page's real address
const LINK = new RegExp(`(["'\`])(?:https://vedictrails\\.com)?/?(${names})\\.html(?=["'\`#?])`, 'g');
const relink = s => s.replace(LINK, (_, q, k) => `${q}/${R[k]}`)
  .replace(/((?:src|href)=")(booking\.js|sankalpa\.js|tour-styles\.css)"/g, '$1/$2"')
  .replaceAll('919920120186', site.whatsapp).replaceAll('+' + site.whatsapp + '"', site.phone + '"').replaceAll('+91 99201 20186', site.phoneShown)
  .replaceAll('+912268818888', site.office).replaceAll('022 6881 8888', site.officeShown);

// ── Titles, sharing cards and facts for search engines ────────
const ORG = { '@type': 'TravelAgency', '@id': D + '/#org', name: 'Vedic Trails', legalName: 'Vedic Hospitality & Travel Private Limited', url: D + '/', logo: D + '/og/vedic-trails.jpg', image: D + '/og/vedic-trails.jpg',
  email: 'concierge@vedictrails.com', telephone: site.phone, address: { '@type': 'PostalAddress', streetAddress: 'A-2, Floor 1, York House, Colaba', addressLocality: 'Mumbai', addressRegion: 'Maharashtra', addressCountry: 'IN' } };
const crumbsLd = c => ({ '@type': 'BreadcrumbList', itemListElement: c.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${D}/${u}` })) });
function headFor(s, { url, title, desc, image, ld = [], noindex }) {
  s = s.replace(/\s*<!-- vt-seo:start -->[\s\S]*?<!-- vt-seo:end -->/, '').replace(/\s*<meta\s+(?:name="description"|(?:property|name)="(?:og|twitter):[^"]*")[^>]*>/g, '').replace(/\s*<link rel="canonical"[^>]*>/g, '');
  const u = `${D}/${url}`, img = image ? image + '?w=1200&h=630&q=75&fm=jpg&fit=crop' : D + '/og/vedic-trails.jpg', e = esc;
  const tags = [`<title>${e(title)}</title>`, `<meta name="description" content="${e(desc)}">`, noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${u}">`,
    '<meta property="og:type" content="website">', '<meta property="og:site_name" content="Vedic Trails">', `<meta property="og:url" content="${u}">`, `<meta property="og:title" content="${e(title)}">`, `<meta property="og:description" content="${e(desc)}">`,
    `<meta property="og:image" content="${e(img)}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', '<meta property="og:locale" content="en_IN">', '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="preconnect" href="https://images.unsplash.com">'];
  if (ld.length) tags.push(`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>`);
  return s.replace(/<title>[\s\S]*?<\/title>/, () => tags.join('\n'));
}
const crumbs = c => `<div class="crumbs" role="navigation" aria-label="Breadcrumb"><ol>${c.map(([n, u], i) => `<li>${i < c.length - 1 ? `<a href="/${u}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}</li>`).join('')}</ol></div>`;
const groupOf = y => { const g = y.url.split('/')[0]; return { journeys: ['Yatras', 'journeys'], circuits: ['Temple circuits', 'circuits'], festivals: ['Festivals', 'festivals'] }[g]; };

// ── Questions on each yatra page, answered from that yatra's own facts ──
function questions(y) {
  const s = y.j.s, hard = y.j.diff, high = y.j.th?.includes('himalayan') && !/^(haridwar|kainchi|himachal|vaishno|ardh)/.test(y.slug) || ['kailash-mansarovar', 'nepal', 'amarnath', 'adi-kailash', 'kedarnath'].includes(y.slug);
  const t = plain(y.name), nd = `${y.n} nights and ${y.d} days`, Q = [];
  Q.push([`What does ${t} cost?`, `From ${inr(y.comfort_inr)} per person on Comfort and ${inr(y.premium_inr)} on Premium, for ${nd}, with two people sharing a room. ${/kumbh/.test(y.slug) ? 'The main bathing dates cost more and are quoted separately. ' : ''}Flights to the start and from the end are extra. We confirm the price in writing before you pay.`]);
  Q.push(['What is the difference between Comfort and Premium?', `Only the stay. Comfort is ${low(y.hotel.Comfort)}. Premium is ${low(y.hotel.Premium)}. The route, guide, vehicle and darshan help are the same.`]);
  if (y.meals) Q.push(['Which meals are included?', `${y.meals}. Tell us in advance if you need Jain, sattvic or no onion and garlic food.`]);
  const elder = s.includes('elder');
  Q.push(['Will it suit elderly parents and children?', high ? (elder ? 'It can, with care. The shrines are at high altitude, so elders need their doctor’s agreement before you book.' : 'It is hard on elders and small children, because the shrines are at high altitude and the days are long. Everyone over fifty should see a doctor first.')
    : hard === 'easy' ? (elder ? 'Yes, at an easy pace. Temples have steps and queues, so tell us about knees, hearts or wheelchairs and we will plan around them.' : 'The walking is easy, but some days are long. Tell us who is travelling and we will slow the plan down or shorten it.')
    : 'Some days have long walks or climbs. Tell us who is travelling before you decide, and we will say plainly if we think it is too much.']);
  const M = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
  if (y.season) { const when = y.season.replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, m => M[m]).replace(/ – /g, ' to ').replace(/ · /g, ', and '); // as shown at the top of the page, in full words
    Q.push(['When should we go?', `${cap(when)}. ${/kumbh/.test(y.slug) ? 'Rooms near the river go first, so settle your date early.' : 'Send us your dates and we will tell you if a festival or a long weekend falls on them.'}`]); }
  Q.push(['Can we change the plan?', 'Yes. The days on this page are a starting point. You can change the dates, the pace, the hotels and the temples, or join it to another yatra.']);
  Q.push(['Is darshan guaranteed?', 'No one can guarantee it. We help with booking where the temple offers it, and the temple sets the timings and the queues.']);
  return Q;
}
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => s[0].toLowerCase() + s.slice(1);
const qaHtml = (Q) => Q.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n        ');

// ── Write the site ────────────────────────────────────────────
fs.rmSync('dist', { recursive: true, force: true });
const out = []; // [address, html, in sitemap]
const put = (url, s, listed = true) => { const f = path.join('dist', (url || 'index') + '.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); s = relink(s); fs.writeFileSync(f, s); out.push([url, s, listed]); };
const META = { // pages other than yatras: [title, description]
  index: ['Private Pilgrimage Tours in India | Vedic Trails', 'Private, tailor-made pilgrimages and temple tours across India: Char Dham, Kashi, Kedarnath, Tirupati, Kerala and more. 53 yatras, each priced openly.'],
  journeys: ['All 53 Yatras: Pilgrimage Tour Packages | Vedic Trails', 'Compare 53 private pilgrimage packages across India, Nepal and Sri Lanka by deity, region, days and price. Every price is per person on twin sharing.'],
  'signature-journeys': ['Signature Spiritual Journeys in India | Vedic Trails', 'Our most considered sacred journeys across India, private and made to order, for travellers who want depth and time at each temple.'],
  'sacred-geography': ['Sacred Map of India: Temples and Dhams | Vedic Trails', 'An interactive map of India’s Jyotirlingas, Shakti Peethas, Char Dham and great temples, with the story of each and the yatras that reach them.'],
  calendar: ['Hindu Festival Calendar 2027 for Pilgrims | Vedic Trails', 'Festival and pilgrimage dates for 2027, month by month: Kumbh snan days, Maha Shivaratri, Char Dham opening, Rath Yatra and where to be for each.'],
  stories: ['Stories from Sacred India | Vedic Trails', null], quiz: ['Which Yatra Is Right for You? Find Yours | Vedic Trails', null], faq: ['Yatra Questions: Price, Darshan, Elders | Vedic Trails', null],
  about: ['About Vedic Trails, Private Pilgrimage Company', null],
};
for (const f of files) {
  const k = f.slice(0, -5); let s = rd(f);
  if (k.startsWith('tour-')) {
    const y = Y[k.slice(5)], u = y.url, c = [['Home', ''], groupOf(y), [plain(y.name), u]];
    s = headFor(s, { url: u, title: `${y.title} | Vedic Trails`, desc: y.desc, image: y.photo, ld: [
      { '@type': 'TouristTrip', '@id': `${D}/${u}#trip`, name: y.title, description: y.desc, url: `${D}/${u}`, image: y.photo + '?w=1200&h=630&q=75&fm=jpg&fit=crop', provider: { '@id': D + '/#org' },
        itinerary: { '@type': 'ItemList', numberOfItems: y.days.length, itemListElement: y.days.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: `Day ${i + 1}: ${d}` })) },
        offers: [['Comfort', y.comfort_inr], ['Premium', y.premium_inr]].map(([n, p]) => ({ '@type': 'Offer', name: n, price: p, priceCurrency: 'INR', url: `${D}/${u}`, description: 'Per person on twin sharing, flights extra' })) },
      ORG, crumbsLd(c)] });
    if (!/<section class="hero has-photo">/.test(s)) fail('no hero on ' + f);
    s = s.replace(/(<section class="hero has-photo">\s*<img [^>]*>)/, (m) => m + '\n  ' + crumbs(c)).replace('<div class="main">', '<div class="main" role="main">').replace('</head>', '<link rel="stylesheet" href="/extra.css">\n</head>');
    const g = guides.filter(x => x.y.includes(y.slug));
    const extra = (/^ardh-kumbh/.test(y.slug) ? `    <section class="section">
      <div class="section-eyebrow">Bathing Dates</div>
      <h2 class="section-title">Eleven days, <em>four Amrit Snans.</em></h2>
      ${rd('content/kumbh-dates.html').trim()}
      <p class="qa-more">Dates as listed by the state. They can still change, so check <a href="https://haridwarkumbh.uk.gov.in/" target="_blank" rel="noopener">the official Kumbh website</a> before you travel.</p>
    </section>\n\n` : '') + `    <section class="section" id="questions">
      <div class="section-eyebrow">Questions</div>
      <h2 class="section-title">Before you <em>decide</em></h2>
      <div class="qa">
        ${qaHtml(questions(y))}
      </div>${g.length ? `\n      <p class="qa-more">Read more: ${g.map(x => `<a href="/${x.url}">${esc(x.name)}</a>`).join(', ')}.</p>` : ''}
    </section>\n`;
    const at = s.search(/\n\s*<\/div>\s*<aside class="booking">/); if (at < 0) fail('no booking card on ' + f);
    s = s.slice(0, at) + '\n\n' + extra + s.slice(at);
    put(u, s);
    continue;
  }
  const t = META[k] || [], title = t[0] || plain(grab(s, /<title>([\s\S]*?)<\/title>/)).replace(' · Vedic Trails', ' | Vedic Trails'), desc = t[1] || plain(grab(s, /<meta name="description" content="([^"]*)"/));
  const ld = k === 'index' ? [ORG, { '@type': 'WebSite', '@id': D + '/#site', url: D + '/', name: 'Vedic Trails', publisher: { '@id': D + '/#org' } }]
    : k.startsWith('story-') ? [{ '@type': 'Article', headline: plain(grab(s, /<h1[^>]*>([\s\S]*?)<\/h1>/)), description: desc, url: `${D}/${k}`, author: { '@id': D + '/#org' }, publisher: { '@id': D + '/#org' } }, ORG, crumbsLd([['Home', ''], ['Stories', 'stories'], [title.split(' | ')[0], k]])] : [];
  s = headFor(s, { url: R[k], title, desc, ld, noindex: k === '404' });
  if (k === 'index') { let i = 0; s = s.replace(/(<div class="imm-slide[^>]*>\s*<img )/g, m => m + `fetchpriority="${i++ ? 'low' : 'high'}" `); }
  s = s.replace(/<button class="imm-dot( active)?" data-scene="(\d)">/g, (_, a = '', n) => `<button class="imm-dot${a}" data-scene="${n}" aria-label="Show photo ${+n + 1}">`);
  if (k === 'journeys') { // the cards above are drawn by script; this list is plain links
    const G = [['Himalaya and the North', y => /Uttarakhand|Himachal|Jammu|Kashmir|Punjab|Nepal/.test(y.j.r)], ['Ganga and Braj', y => /Uttar Pradesh|Bihar/.test(y.j.r)], ['West and Central India', y => /Maharashtra|Gujarat|Rajasthan|Madhya/.test(y.j.r)],
      ['South India and Sri Lanka', y => /Tamil|Kerala|Andhra|Karnataka|Sri Lanka/.test(y.j.r)], ['East and the North East', y => /Odisha|Bengal|Assam/.test(y.j.r)], ['Across India', () => true]], used = new Set();
    const list = `<section class="all-list" id="all-yatras"><h2>Every yatra, <em>by region</em></h2><div class="all-cols">${G.map(([n, test]) => { const L = by.filter(y => !used.has(y.slug) && test(y)); L.forEach(y => used.add(y.slug));
      return `<div><h3>${n}</h3><ul>${L.map(y => `<li><a href="/${y.url}">${esc(plain(y.name))}</a> <span>${y.n} nights, ${inr(y.from_price_inr)}</span></li>`).join('')}</ul></div>`; }).join('')}</div></section>\n`;
    if (used.size !== by.length || !s.includes('<div class="cta-section">')) fail('journeys list'); s = s.replace('<div class="cta-section">', list + '<div class="cta-section">').replace('</head>', '<link rel="stylesheet" href="/extra.css">\n</head>');
  }
  if (!/<main\b|role="main"/.test(s)) { // tells screen readers and search engines where the page itself begins
    const from = s.search(/(?<=id="vt-mobile-menu">[\s\S]*?<\/ul>\s*<\/div>)/), to = s.indexOf('<footer class="vt-footer">');
    if (from > 0 && to > from) s = s.slice(0, from) + '\n<main style="display:contents">' + s.slice(from, to) + '</main>\n' + s.slice(to); else fail('no frame on ' + f);
  }
  put(R[k], s, k !== '404');
}

// ── Guides, destinations and lists, in the same frame as the About page ──
const frame = rd('about.html'), A = frame.indexOf('<section class="pg-hero">'), Z = frame.indexOf('<footer class="vt-footer">'); if (A < 0 || Z < 0) fail('about.html frame');
const page = (o, body) => headFor(frame.slice(0, A).replace('</head>', '<link rel="stylesheet" href="/extra.css">\n</head>') + `<main>\n${body}\n</main>\n` + frame.slice(Z), o);
const card = y => `<a class="y-card" href="/${y.url}"><img src="${y.photo}?w=640&h=420&q=62&auto=format&fit=crop" width="640" height="420" alt="${y.alt}" loading="lazy"><strong>${esc(plain(y.name))}</strong><span>${y.n} nights, from ${inr(y.from_price_inr)} per person</span></a>`;
for (const g of guides) {
  for (const s of g.y) if (!Y[s]) fail(`${g.file} names ${s}`);
  const c = [['Home', ''], ['Guides', 'guides'], [g.name, g.url]];
  const body = g.body.replace('<!-- kumbh-dates -->', rd('content/kumbh-dates.html').trim()).replace('<section class="pg-hero">', `<section class="pg-hero">\n  ${crumbs(c)}`).replace(/<\/section>\s*$/, `  <p class="pg-note">Written by the Vedic Trails team. Facts checked on 2 January 2027. Dates and temple rules can change, so confirm them before you travel.</p>\n</section>\n<section class="y-row"><h2>Yatras for this journey</h2><div class="y-cards">${g.y.map(s => card(Y[s])).join('')}</div></section>`);
  put(g.url, page({ url: g.url, title: `${g.title} | Vedic Trails`, desc: g.description, image: Y[g.y[0]].photo, ld: [{ '@type': 'Article', headline: g.title, description: g.description, image: Y[g.y[0]].photo + '?w=1200&h=630&q=75&fm=jpg&fit=crop', dateModified: '2027-01-02', datePublished: '2027-01-02', url: `${D}/${g.url}`, author: { '@id': D + '/#org' }, publisher: { '@id': D + '/#org' } }, ORG, crumbsLd(c)] }, body));
}
const hub = (url, title, desc, eyebrow, h1, p, inner) => { const c = [['Home', ''], [eyebrow, url]]; put(url, page({ url, title: title + ' | Vedic Trails', desc, ld: [crumbsLd(c)] }, `<section class="pg-hero">\n  ${crumbs(c)}\n  <h1>${h1}</h1>\n  <p>${p}</p>\n</section>\n${inner}`)); };
const of = p => by.filter(y => y.url.startsWith(p + '/'));
hub('circuits', 'Temple Circuit Tours of India, Private', `Private temple circuits across India and Sri Lanka: Jyotirlingas, Shakti Peethas, the Ramayana trail, Tamil Nadu, Kerala and more. ${of('circuits').length} routes with open prices.`, 'Temple circuits', 'Temples joined <em>by one thread</em>', 'A deity, a scripture or a dynasty links every temple on a circuit. Choose the thread, and we will plan the days.', `<section class="y-row"><div class="y-cards">${of('circuits').map(card).join('')}</div></section>`);
hub('festivals', 'Kumbh and Festival Yatras 2027', 'Guided yatras for the Haridwar Ardh Kumbh and the Nashik Simhastha Kumbh in 2027, with all bathing dates and open prices.', 'Festivals', 'Two Kumbhs <em>in one year</em>', 'Haridwar from 14 January to 20 April 2027, and Nashik from 2 August to 12 September. Rooms go months ahead.', `<section class="y-row"><div class="y-cards">${of('festivals').map(card).join('')}</div></section>\n<section class="pg-body"><h2>Haridwar Ardh Kumbh bathing dates</h2>${rd('content/kumbh-dates.html')}<p>More on choosing your day in our <a href="/destinations/haridwar">Haridwar guide</a>. For every other festival, see the <a href="/calendar">sacred calendar</a>.</p></section>`);
hub('guides', 'Pilgrimage Guides for India', 'Plain answers before a yatra: when to visit Kedarnath, how to plan Char Dham, the Guruvayur dress code, Varanasi timings and travelling with parents.', 'Guides', 'Know <em>before you go</em>', 'Short, checked answers to what families ask us first.', `<section class="pg-body g-list">${guides.map(g => `<a href="/${g.url}"><strong>${esc(g.title)}</strong><span>${esc(g.description)}</span></a>`).join('')}</section>`);

// ── Advertising landing pages: one per campaign, kept out of search ──
for (const l of landing) {
  const y = Y[l.yatra] || fail('landing ' + l.path), ld = [];
  const body = `<body class="lp" data-tour-id="${y.slug}" data-lp="${l.path.split('/')[1]}" data-name="${esc(plain(y.name))}">
<header class="lp-top"><a href="/" class="vt-logo" aria-label="Vedic Trails home"><img src="/brand/vedic-trails-mark.svg" alt="" width="34" height="34"><span class="vt-logo-text">Vedic Trails</span></a><a class="lp-call" href="tel:${site.phone}">Call us</a></header>
<main>
<section class="lp-hero"><div class="lp-words"><h1>${l.h1}</h1><p>${esc(l.sub)}</p>
<p class="lp-price"><strong>From ${inr(y.from_price_inr)}</strong> per person on twin sharing, ${y.n} nights. Flights extra.</p>
<form class="lp-form" id="lpForm" novalidate><h2>Ask for a plan and a price</h2>
<label for="lp-name">Your name</label><input id="lp-name" name="name" autocomplete="name" required>
<label for="lp-phone">Phone or WhatsApp</label><input id="lp-phone" name="tel" type="tel" autocomplete="tel" required>
<label for="lp-when">When would you like to go?</label><input id="lp-when" name="when" placeholder="For example, second week of March">
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
<p class="lp-err" id="lpErr" role="alert" hidden>Please add your name and a phone number.</p>
<button type="submit">Continue on WhatsApp</button><p class="lp-note" id="lpNote" aria-live="polite">Your words open in WhatsApp. Press send there and we will reply within one working day. No payment now. We use your details only to answer you: see <a href="/privacy">Privacy</a>.</p></form></div>
<img class="lp-photo" src="${y.photo}?w=1000&q=68&auto=format&fit=crop" srcset="${[480, 800, 1200, 1600].map(w => `${y.photo}?w=${w}&q=68&auto=format&fit=crop ${w}w`).join(', ')}" sizes="(min-width:901px) 48vw, 100vw" alt="${y.alt}" fetchpriority="high"></section>
<section class="lp-why">${l.why.map(([a, b]) => `<div><h2>${esc(a)}</h2><p>${esc(b)}</p></div>`).join('')}</section>
${l.kumbh ? `<section class="lp-sec"><h2>Bathing dates, 2027</h2>${rd('content/kumbh-dates.html')}</section>` : ''}
<section class="lp-sec"><h2>The ${y.d} days</h2><ol class="lp-days">${y.days.map(d => `<li>${esc(d)}</li>`).join('')}</ol><p><a href="/${y.url}">See the full day plan, what is included and both hotel levels</a></p></section>
<section class="lp-sec"><h2>What it costs</h2><table><tr><th>Stay</th><th>Hotels</th><th>Per person</th></tr><tr><td>Comfort</td><td>${esc(y.hotel.Comfort)}</td><td>${inr(y.comfort_inr)}</td></tr><tr><td>Premium</td><td>${esc(y.hotel.Premium)}</td><td>${inr(y.premium_inr)}</td></tr></table><p>For two people sharing a room. ${esc(y.meals)}. We confirm the final price in writing before you pay.</p></section>
<section class="lp-sec"><h2>Questions</h2><div class="qa">${qaHtml(l.faq)}</div></section>
<section class="lp-sec lp-who"><h2>Who you are dealing with</h2><p>Vedic Trails is a brand of Vedic Hospitality &amp; Travel Private Limited, CIN U52291MH2026PTC473006, York House, Colaba, Mumbai. Read <a href="/about">about us</a> and our <a href="/refund-policy">cancellation policy</a>.</p></section>
</main>
<div class="lp-bar"><a href="#lpForm" class="lp-bar-main">Ask for a price</a><a href="https://wa.me/${site.whatsapp}" target="_blank" rel="noopener" class="lp-wa">WhatsApp</a></div>
<footer class="lp-foot"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refund-policy">Cancellation and refunds</a></footer>
<script src="/lp.js" defer></script><script src="/analytics.js" defer></script>
</body></html>`;
  const head = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title></title>\n<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap" rel="stylesheet">\n<link rel="stylesheet" href="/extra.css">\n<link rel="stylesheet" href="/lp.css">\n</head>\n';
  put(l.path, headFor(head, { url: l.path, title: `${l.title} | Vedic Trails`, desc: l.sub, image: y.photo, noindex: true }) + body, false);
}

// ── Files the pages use ───────────────────────────────────────
const IDS = { GA4: 'ga4', ADS: 'googleAds', ADS_LABEL: 'googleAdsLabel' }, tag = {};
const ASSET = /(["'])\/([\w-]+\.(?:css|js))(?:\?v=\w+)?\1/g, versioned = s => s.replace(ASSET, (m, q, f) => tag[f] ? `${q}/${f}?v=${tag[f]}${q}` : m);
// Each design file is asked for with a tag made from its contents. Phones may keep it for a month, and a change still shows at once.
const assets = fs.readdirSync('.').filter(f => /\.(css|js)$/.test(f)).map(f => [f, relink(rd(f)).replace(/__(GA4|ADS|ADS_LABEL)__/g, (_, k) => site[IDS[k]])]);
const calls = ([f, s]) => [...s.matchAll(ASSET)].some(m => assets.some(a => a[0] === m[2])); // files that load others are tagged last
for (const [f, s] of [...assets.filter(a => !calls(a)), ...assets.filter(calls)]) { const t = versioned(s); tag[f] = createHash('sha256').update(t).digest('hex').slice(0, 10); fs.writeFileSync('dist/' + f, t); }
for (const o of out) { o[1] = versioned(o[1]); fs.writeFileSync(path.join('dist', (o[0] || 'index') + '.html'), o[1]); }
for (const d of ['brand', 'og']) fs.cpSync(d, 'dist/' + d, { recursive: true });
const listed = out.filter(o => o[2]).map(o => o[0]).sort();
fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map(u => `  <url><loc>${D}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
// LAUNCH: when vedictrails.com is live, set "launched": true in content/site.json and remove the X-Robots-Tag header from vercel.json
fs.writeFileSync('dist/robots.txt', site.launched ? `User-agent: *\nAllow: /\n\nSitemap: ${D}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');

// ── Checks: a broken site stops here and never goes live ──────
const V = JSON.parse(rd('vercel.json')), want = by.map(y => ({ source: '/tour-' + y.slug, destination: '/' + y.url, permanent: true })).concat({ source: '/destinations', destination: '/guides', permanent: false }, { source: '/offers', destination: '/journeys', permanent: false });
if (process.argv.includes('--config')) { V.redirects = [...V.redirects.filter(r => !/^\/(tour-|destinations|offers)/.test(r.source)), ...want]; fs.writeFileSync('vercel.json', JSON.stringify(V, null, 2) + '\n'); }
for (const w of want) if (!V.redirects.some(r => r.source === w.source && r.destination === w.destination)) fail('vercel.json has no redirect for ' + w.source + '. Run node build.mjs --config');
if (!!site.launched === (V.headers || []).some(h => JSON.stringify(h).includes('noindex'))) fail('content/site.json and vercel.json disagree about being launched');
// Cloudflare reads the same rules from these two files (an old link may come with or without .html)
fs.writeFileSync('dist/_redirects', V.redirects.filter(r => !r.source.includes('(')).flatMap(r => [r.source, ...(/^\/tour-/.test(r.source) ? [r.source + '.html'] : [])].map(u => `${u} ${r.destination} ${r.permanent ? 301 : 302}`))
  .concat('/vedic-trails-homepage* / 301', '/vedic-trails-atlas* /sacred-geography 301').join('\n') + '\n');
fs.writeFileSync('dist/_headers', site.launched ? 'https://:project.workers.dev/*\n  X-Robots-Tag: noindex\nhttps://:version.:project.workers.dev/*\n  X-Robots-Tag: noindex\n' : '/*\n  X-Robots-Tag: noindex, nofollow\n');
fs.appendFileSync('dist/_headers', ['/*.css', '/*.js'].map(p => `${p}\n  ! Cache-Control\n  Cache-Control: public, max-age=2592000\n`).join('') + '/brand/*\n  ! Cache-Control\n  Cache-Control: public, max-age=3600\n');
const ok = new Set(out.map(o => '/' + o[0])), T = new Map(), bad = [], inbound = new Map();
for (const [u, s, l] of out) {
  const t = grab(s, /<title>([\s\S]*?)<\/title>/), d = grab(s, /name="description" content="([^"]*)"/);
  if (T.has(t)) bad.push(`same title: ${u} and ${T.get(t)}`); T.set(t, u);
  if (!d || l && (plain(d).length < 60 || plain(d).length > 170)) bad.push(`description ${plain(d).length} characters: /${u}`);
  if (plain(t).length > 65) bad.push(`title ${plain(t).length} characters: /${u}`);
  if ((s.replace(/<script[\s\S]*?<\/script>/g, '').match(/<h1\b/g) || []).length !== 1) bad.push('not exactly one h1: /' + u);
  for (const m of s.matchAll(/(?:src|href)="(\/[\w-]+\.(?:css|js))"/g)) bad.push(`no version tag on ${m[1]} on /${u}`);
  if (/\.html["'`]/.test(s)) bad.push('old link on /' + u + ' ' + s.match(/.{40}\.html["'`]/)?.[0]);
  for (const m of s.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/href="([^"]*)"/g)) {
    const h = m[1]; if (/^(https?:|mailto:|tel:|#)/.test(h) || /\.(css|svg|js|webp)(\?v=\w+)?$/.test(h)) continue;
    const p = h.split(/[#?]/)[0]; if (!p.startsWith('/')) bad.push(`link "${h}" on /${u}`); else if (!ok.has(p)) bad.push(`dead link ${h} on /${u}`); else if (p !== '/' + u) inbound.set(p, (inbound.get(p) || 0) + 1);
  }
}
for (const u of listed) if (u && !inbound.get('/' + u)) bad.push('nothing links to /' + u);
if (bad.length) fail('\n  ' + bad.join('\n  '));
console.log(`${out.length} pages built, ${listed.length} in the sitemap, ${landing.length} landing pages`);
