#!/usr/bin/env python3
"""Builds the thirty yatra pages added in January 2027 and lists them on journeys.html.
  python3 tools/new_yatras.py && python3 tools/flights.py && python3 tools/sync_yatras.py --write && python3 tools/seo.py
Words live in tools/new_yatras_data.txt. Prices live in yatras.csv: while a price is
blank the page says "On request"; fill it in, run the line above, and it shows."""
import os, re, csv, json, html
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
rd = lambda f: open(f, encoding='utf8').read()
def wr(f, s): open(f, 'w', encoding='utf8').write(s)
OWN = dict(zip('ardh-kumbh-haridwar haridwar-rishikesh kedarnath-badrinath kedarnath-badrinath-helicopter char-dham-helicopter amritsar vaishno-devi-amritsar varanasi-prayagraj amarnath adi-kailash kedarnath badrinath-hemkund ayodhya-weekend uttar-pradesh kainchi-nainital'.split(), ['Shisma'] * 15))
OWN.update({'nashik-kumbh': 'Nadir', 'ashtavinayak': 'Nadir', 'pandharpur': 'Nadir', 'gujarat-mp-jyotirlingas': 'Nadir', 'madurai-rameswaram-kanyakumari': 'Pooja', 'arunachala': 'Pooja', 'murugan': 'Pooja', 'sabarimala': 'John', 'guruvayur-thrissur': 'John'})
# ---- read the words
T = []
for block in rd('tools/new_yatras_data.txt').split('\n@ ')[1:]:
    L = block.strip().split('\n'); k = [x.strip() for x in L[0].split(' | ')]
    y = dict(zip('id name h1 h2 n region season img alt pos'.split(), k)); assert len(k) == 10, k
    y.update(n=int(y['n']), P=[], D=[], N=[], X=[])
    for l in L[1:]:
        if not l.strip(): continue
        c, v = l[0], l[2:].strip()
        if c in 'PNX': y[c].append(v)
        elif c == 'D': y['D'].append([x.strip() for x in v.split(' | ')]); assert len(y['D'][-1]) == 4, v
        elif c == 'A': y['A'] = [x.strip() for x in v.split(',')]
        elif c == 'F': y['F'] = json.loads(v)
        else: y[c] = v
    assert len(y['D']) == y['n'] + 1, (y['id'], len(y['D']), y['n'])
    y['dur'] = f"{y['n']}N · {y['n']+1}D"; T.append(y)
ids = {y['id'] for y in T}; assert len(T) == 30 == len(ids)
# ---- yatras.csv keeps any price already filled in
rows = list(csv.DictReader(open('yatras.csv', encoding='utf8'))); F = list(rows[0]); by = {r['slug']: r for r in rows}
for y in T:
    r = by.setdefault(y['id'], dict(slug=y['id'], from_price_inr='', owner=OWN.get(y['id'], 'Unassigned'), confirmed='no'))
    r.update(name=y['name'], duration=y['dur'])
with open('yatras.csv', 'w', encoding='utf8', newline='') as f:
    w = csv.DictWriter(f, F, lineterminator='\n'); w.writeheader(); w.writerows(by[k] for k in sorted(by))
def inr(n):
    s = str(int(n)); h, t = s[:-3], s[-3:]; p = []
    while len(h) > 2: p.insert(0, h[-2:]); h = h[:-2]
    return '₹' + ','.join(([h] if h else []) + p + [t])
price = lambda i: inr(by[i]['from_price_inr']) if by[i]['from_price_inr'] else None
# ---- journeys.html
j = rd('journeys.html'); m = re.search(r'const J=(\[.*?\]);\n', j); J = [x for x in json.loads(m.group(1)) if x['id'] not in ids]
pos, alt = [dict(re.findall(r'"([\w-]+)":"([^"]*)"', x)) for x in re.search(r'const PP=\{(.*?)\},PA=\{(.*?)\};', j).groups()]
short = {x['id']: (x['t'], x['img']) for x in J}
for y in T:
    d = y['n'] + 1; f = y['F']; p = price(y['id'])
    J.append({"id": y['id'], "t": y['name'], "te": y['T'], "url": f"tour-{y['id']}.html", "r": y['region'], "rk": f['rk'], "d": f['d'], "dur": y['dur'], "dd": d,
              "dk": 'weekend' if d <= 3 else 'short' if d <= 5 else 'medium' if d <= 9 else 'long', "p": int(by[y['id']]['from_price_inr'] or 0), "pd": p or 'On request',
              "diff": f['diff'], "s": f['s'], "th": f['th'], "mood": y['M'], "g": f['g'], "img": 'photo-' + y['img'], "feat": f.get('feat', False), "tag": f['tag']})
    pos[y['id']] = y['pos']; alt[y['id']] = y['alt']; short[y['id']] = (y['name'], 'photo-' + y['img'])
dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
j = j[:m.start()] + 'const J=' + dump(J) + ';\n' + j[m.end():]
j = re.sub(r'const PP=\{.*?\},PA=\{.*?\};', lambda _: f'const PP={dump(pos)},PA={dump(alt)};', j)
wr('journeys.html', j)
# ---- pages, from the Mathura page
base = rd('tour-mathura.html'); dur = {k: r['duration'] for k, r in by.items()}
U = lambda i, w: f'https://images.unsplash.com/photo-{i}?w={w}&q=82&auto=format&fit=crop'
def cut(s, a, b, new):  # replace from a up to (not including) b
    i = s.index(a); return s[:i] + new + s[s.index(b, i):]
e = html.escape
for y in T:
    p = price(y['id']); s = base; nd = f"{y['n']} Nights · {y['n']+1} Days"; enq = y['F']['tag'] == 'Enquiry only'
    title = f"{y['name']} · {y['dur']} · Vedic Trails"
    desc = f"{y['T']}. {y['n']} nights, {y['n']+1} days. " + (f"From {p}." if p else ('Enquiry only.' if enq else 'Price on request.'))
    s = re.sub(r'<title>.*?</title>', f'<title>{e(title)}</title>', s, count=1)
    s = re.sub(r'\n<!-- vt-seo:start -->.*?<!-- vt-seo:end -->', '', s, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*">', lambda _: f'<meta name="description" content="{e(desc)}">', s, count=1)
    s = s.replace('<body data-tour-id="mathura">', f'<body data-tour-id="{y["id"]}"' + ('' if p and not enq else ' data-enquiry="1"') + '>')
    meta = [('Duration', nd), ('Region', y['region']), ('Best Season', y['season'])]
    hero = f'''<section class="hero has-photo">
  <img class="hero-photo" src="{U(y['img'],1600)}" srcset="{U(y['img'],900)} 900w, {U(y['img'],1600)} 1600w, {U(y['img'],2400)} 2400w" sizes="(max-width:900px) 100vw, 46vw" style="object-position:{y['pos']}" alt="{e(y['alt'])}" fetchpriority="high" />
  <div class="hero-eyebrow">{y['T']}</div>
  <h1 class="hero-title">{y['h1']}<br><em>{y['h2']}</em></h1>
  <p class="hero-sub">{y['S']}</p>

  <div class="hero-meta">
''' + ''.join(f'''    <div>
      <div class="hero-meta-item-label">{a}</div>
      <div class="hero-meta-item-value">{b}</div>
    </div>
''' for a, b in meta) + f'''    <div>
      <div class="hero-meta-item-label">{'Starting From' if p else 'Price'}</div>
      <div class="hero-meta-item-value price"><em>{p or 'On request'}</em>{' / person' if p else ''}</div>
    </div>
  </div>
</section>

'''
    s = cut(s, '<section class="hero has-photo">', '<div class="main">', hero)
    s = cut(s, '      <h2 class="section-title">', '    <section class="section">\n      <div class="section-eyebrow">Day by Day', f'''      <h2 class="section-title">{y['H']}</h2>
      <div class="section-prose">
''' + ''.join(f'        <p>{x}</p>\n' for x in y['P']) + '      </div>\n    </section>\n\n')
    li = lambda xs: '\n'.join(f'            <li>{x}</li>' for x in xs)
    days = ''.join(f'''      <div class="day">
        <div class="day-num-col">
          <div class="day-num">{i:02d}</div>
          <div class="day-label">Day {i:02d}</div>
        </div>
        <div class="day-content">
          <h3 class="day-title">{a}</h3>
          <div class="day-subtitle">{b}</div>
          <p class="day-prose">{c}</p>
          <div class="day-includes">
            <div class="day-includes-label">Planned Today</div>
            <ul class="day-includes-list">
{li([x.strip() for x in d.split(';')])}
            </ul>
          </div>
        </div>
      </div>

''' for i, (a, b, c, d) in enumerate(y['D'], 1))
    s = cut(s, '      <div class="day">', '    </section>', days)
    inc = [f"{y['n']} nights' stay on twin sharing", 'Breakfast and dinner, vegetarian', 'Transfers and drives shown in the itinerary', 'Help with darshan, registration and permits where they apply'] + y['X'] + ['A point of contact on WhatsApp through the yatra']
    exc = ['Flights and trains to the starting point', 'Travel insurance', 'Temple offerings, special puja and paid darshan tickets', 'Ponies, palkis, porters and personal expenses', 'Anything not written in your quote']
    s = cut(s, '      <div class="section-eyebrow">What\'s Included', '  </div>\n\n  <aside', f'''      <div class="section-eyebrow">What's Planned</div>
      <h2 class="section-title">Confirmed in writing, <em>in your quote.</em></h2>
      <div class="inc-exc">
        <div class="inc-exc-incl">
          <h3 class="inc-exc-block-title"><span class="inc-mark">✓</span> Planned</h3>
          <ul>
{li(inc)}
          </ul>
        </div>
        <div class="inc-exc-excl">
          <h3 class="inc-exc-block-title"><span class="exc-mark">✕</span> Not Included</h3>
          <ul>
{li(exc)}
          </ul>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-eyebrow">Before You Go</div>
      <h2 class="section-title">What you should <em>know first.</em></h2>
      <div class="section-prose yatra-notes">
''' + ''.join(f'        <p>{x}</p>\n' for x in y['N']) + '      </div>\n    </section>\n\n')
    dep = '2027 dates only' if y['F']['tag'] == '2027 only' else 'On enquiry' if enq else 'In season' if y['F']['diff'] != 'easy' or 'helicopter' in y['id'] else 'On request'
    facts = [('Duration', y['dur']), ('Group', 'Private'), ('Departures', dep), ('Difficulty', {'easy': 'Easy', 'moderate': 'Moderate', 'difficult': 'Demanding'}[y['F']['diff']])]
    s = cut(s, '    <div class="booking-eyebrow">', '    <a href="https://wa.me', f'''    <div class="booking-eyebrow">{'Starting From' if p else 'Price'}</div>
    <div class="booking-price-row">
      <span class="booking-price">{p or 'On request'}</span>{'''
      <span class="booking-price-from">/ person</span>''' if p else ''}
    </div>
    <div class="booking-price-meta">{'Twin sharing' if p else 'This yatra is open for enquiries only' if enq else 'Quoted for your dates and group'}</div>

    <div class="booking-divider"></div>

    <div class="booking-facts">
''' + ''.join(f'''      <div class="booking-fact">
        <div class="booking-fact-label">{a}</div>
        <div class="booking-fact-value">{b}</div>
      </div>
''' for a, b in facts) + f'''    </div>

    <button class="booking-btn">{'Ask About This Yatra' if enq else 'Reserve This Journey' if p else 'Request a Quote'}</button>
''')
    from urllib.parse import quote
    s = re.sub(r'text=Hello[^"]*"', lambda _: 'text=' + quote(f"Hello, I'd like to know more about the {y['name']} yatra") + '"', s)
    s = s.replace('No advance payment required to reserve.<br>Speak to our team first.', 'No payment to enquire.<br>Speak to our team first.' if enq or not p else 'No advance payment required to reserve.<br>Speak to our team first.')
    cards = ''.join(f'''        <a href="tour-{a}.html" class="also-card">
          <img class="also-card-photo" src="{U(short[a][1][6:],900)}" style="object-position:{pos[a]}" alt="" loading="lazy" />
          <div class="also-card-name">{short[a][0]}</div>
          <div class="also-card-meta">{dur[a]}</div>
          <div class="also-card-price">{'From ' + price(a) if price(a) else 'Price on request'}</div>
        </a>
''' for a in y['A'])
    s = cut(s, '        <a href="tour-krishna.html" class="also-card">', '    </div>\n  </div>\n</section>\n\n<div class="concierge">', cards)
    s = s.replace('<script src="sankalpa.js"></script>\n', '')
    assert 'athura' not in s or y['id'] in ('uttar-pradesh', 'khatu-shyam'), y['id']
    wr(f"tour-{y['id']}.html", s)
print(len(T), 'pages built;', sum(1 for y in T if not price(y['id'])), 'on request')
