#!/usr/bin/env python3
"""Says which hotels the price covers. Safe to re-run; run it after tools/new_yatras.py.
Only for yatras sold on the 3-star price. LODGE routes have stops with no 3-star hotel."""
import os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STAR = ['buddhist', 'ujjain', 'jyotirlinga-mh', 'puri-rameswaram', 'uttar-pradesh', 'pandharpur', 'gujarat-mp-jyotirlingas',
        'arunachala', 'murugan', 'sabarimala', 'guruvayur-thrissur', 'gaya-pind-daan', 'khatu-shyam']
LODGE = ['andhra', 'amarnath', 'kedarnath', 'badrinath-hemkund', 'nepal', 'kailash-mansarovar']
for i in STAR + LODGE:
    f = f'tour-{i}.html'; s = open(f, encoding='utf8').read(); lodge = i in LODGE
    a, x = s.index('class="inc-exc-incl"'), s.index('class="inc-exc-excl"'); inc = s[a:x]
    def line(m):
        where = re.search(r' \([^)]*×[^)]*\)', m[0]); where = where[0] if where else ''
        hotels = 'in 3-star hotels where there are any, and simple guesthouses or lodges elsewhere' if lodge else 'in 3-star hotels'
        return f'<li>{m[1]} nights on twin sharing, {hotels}{where}</li>'
    inc, n = re.subn(r"<li>(\d+) nights(?:' stay on twin sharing| accommodation| on twin sharing)[^<]*</li>", line, inc); assert n == 1, (f, n)
    s = s[:a] + inc + s[x:]
    s, n = re.subn(r'(<div class="booking-price-meta">)[^<]*', r'\1Twin sharing · ' + ('3-star hotels where available' if lodge else '3-star hotels'), s); assert n == 1, (f, n)
    open(f, 'w', encoding='utf8').write(s)
print(len(STAR + LODGE), 'pages name their hotels')
