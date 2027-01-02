#!/usr/bin/env python3
"""Technical SEO pass. Idempotent — re-run after any page or yatras.csv change.
  python3 tools/seo.py
Writes per page (between vt-seo markers): canonical, Open Graph, Twitter card,
JSON-LD (TravelAgency sitewide on home; TouristTrip+Offer+Breadcrumb on yatras).
Also regenerates sitemap.xml."""
import os, re, glob, csv, json, html, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
DOMAIN = 'https://vedictrails.com'
OG_IMG = DOMAIN + '/og/vedic-trails.jpg'
Y = {r['slug']: r for r in csv.DictReader(open('yatras.csv'))}
EXCLUDE = {'404.html'}  # pages to keep out of sitemap
ORG = {"@type": "TravelAgency", "@id": DOMAIN + "/#org", "name": "Vedic Trails",
       "legalName": "Vedic Hospitality & Travel Private Limited", "url": DOMAIN + "/",
       "logo": OG_IMG, "image": OG_IMG, "email": "concierge@vedictrails.com", "telephone": "+91-99201-20186",
       "slogan": "Not just a tour. A path to higher consciousness.",
       "address": {"@type": "PostalAddress", "streetAddress": "A-2, Floor 1, York House, Colaba",
                   "addressLocality": "Mumbai", "addressRegion": "Maharashtra", "addressCountry": "IN"},
       "areaServed": "IN"}
def url_for(f): return DOMAIN + '/' if f == 'index.html' else f"{DOMAIN}/{f[:-5]}"
STRIP = [r'\s*<!-- vt-seo:start -->.*?<!-- vt-seo:end -->', r'\s*<link rel="canonical"[^>]*>',
         r'\s*<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>']
def page_ld(f, title, desc):
    if f == 'index.html':
        return [ORG, {"@type": "WebSite", "@id": DOMAIN + "/#site", "url": DOMAIN + "/", "name": "Vedic Trails", "publisher": {"@id": DOMAIN + "/#org"}}]
    if f.startswith('tour-') and f[5:-5] in Y:
        y = Y[f[5:-5]]; nights, days = re.findall(r'\d+', y['duration'])
        offer = {"offers": {"@type": "Offer", "price": y['from_price_inr'], "priceCurrency": "INR",
                            "availability": "https://schema.org/InStock", "url": url_for(f),
                            "description": f"From price per person, twin sharing · {y['duration']}"}} if y['from_price_inr'] else {}
        return [{"@type": "TouristTrip", "name": y['name'], "description": desc, "url": url_for(f),
                 "image": OG_IMG, "touristType": "Pilgrimage",
                 "provider": {"@id": DOMAIN + "/#org", "@type": "TravelAgency", "name": "Vedic Trails"},
                 **offer},
                {"@type": "BreadcrumbList", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Home", "item": DOMAIN + "/"},
                    {"@type": "ListItem", "position": 2, "name": "Yatras", "item": DOMAIN + "/journeys"},
                    {"@type": "ListItem", "position": 3, "name": y['name'], "item": url_for(f)}]}]
    if f == 'faq.html':
        t = open(f).read(); qa = re.findall(r'<summary>(.*?)</summary><div>(.*?)</div></details>', t, re.S)
        strip = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()
        return [{"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": strip(q),
                 "acceptedAnswer": {"@type": "Answer", "text": strip(a)}} for q, a in qa]}]
    return []
pages = sorted(p for p in glob.glob('*.html'))
for f in pages:
    t = open(f).read()
    for pat in STRIP: t = re.sub(pat, '', t, flags=re.S)
    title = html.unescape(re.search(r'<title>(.*?)</title>', t, re.S).group(1).strip())
    m = re.search(r'<meta name="description" content="([^"]*)"', t)
    desc = html.unescape(m.group(1)) if m else "Sacred journeys across India, designed with intention — temple circuits, pilgrimages and spiritual retreats by Vedic Trails."
    e = lambda s: html.escape(s, quote=True)
    u = url_for(f)
    block = [f'<link rel="canonical" href="{u}" />',
             f'<meta property="og:type" content="website" />', f'<meta property="og:site_name" content="Vedic Trails" />',
             f'<meta property="og:url" content="{u}" />', f'<meta property="og:title" content="{e(title)}" />',
             f'<meta property="og:description" content="{e(desc)}" />', f'<meta property="og:image" content="{OG_IMG}" />',
             '<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />',
             '<meta property="og:locale" content="en_IN" />',
             '<meta name="twitter:card" content="summary_large_image" />', f'<meta name="twitter:title" content="{e(title)}" />',
             f'<meta name="twitter:description" content="{e(desc)}" />', f'<meta name="twitter:image" content="{OG_IMG}" />']
    if not m: block.insert(0, f'<meta name="description" content="{e(desc)}" />')
    ld = page_ld(f, title, desc)
    if ld: block.append('<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": ld}, ensure_ascii=False) + '</script>')
    ins = '\n<!-- vt-seo:start -->\n' + '\n'.join(block) + '\n<!-- vt-seo:end -->'
    t = re.sub(r'(<title>.*?</title>)', lambda mm: mm.group(1) + ins, t, count=1, flags=re.S)
    open(f, 'w').write(t)
today = datetime.date.today().isoformat()
pri = lambda f: '1.0' if f == 'index.html' else '0.9' if f in ('journeys.html',) or f.startswith('tour-') else '0.6' if f in ('privacy.html','terms.html','refund-policy.html') else '0.7'
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
sm += [f'  <url><loc>{url_for(f)}</loc><lastmod>{today}</lastmod><priority>{pri(f)}</priority></url>' for f in pages if f not in EXCLUDE]
open('sitemap.xml', 'w').write('\n'.join(sm + ['</urlset>', '']))
print(f'{len(pages)} pages tagged; sitemap.xml written')
