#!/usr/bin/env python3
"""Sets the meal plan on every yatra page. Safe to re-run; run it after tools/new_yatras.py.
Mountain yatras include breakfast and dinner. Every other yatra includes breakfast only.
Kailash and Adi Kailash include lunch too, as there is little to buy on the way."""
import glob, os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MOUNTAIN = {'char-dham', 'char-dham-helicopter', 'kedarnath', 'kedarnath-badrinath', 'kedarnath-badrinath-helicopter',
            'badrinath-hemkund', 'amarnath', 'adi-kailash', 'kailash-mansarovar'}
FULL = {'adi-kailash', 'kailash-mansarovar'}
PROSE = [  # dinners promised in the day plans
 (' Prasadam dinner.</p>', '</p>'), (' Dinner at a traditional Kerala thali restaurant.', ''), (' Dinner and overnight in Ayodhya.', ' Overnight in Ayodhya.'),
 ('walk through the French Quarter, dinner at a heritage Tamil restaurant.', 'and a walk through the French Quarter.'), (' Late dinner of Dogri specialties.', ''),
 ('After lunch, drive down the valley', 'In the afternoon, drive down the valley'), ('(5 hours). Lunch and rest at hotel.', '(5 hours). Rest at the hotel.'), ('Drive to Ayodhya with lunch stop', 'Drive to Ayodhya'),
]
KEEP = re.compile(r'free (prasadam )?meal|hot meals', re.I)   # temple kitchens, and the night at Kedarnath
MEAL = re.compile(r'\b(all (vegetarian )?meals|dinners?|lunch(es)?|thali)\b', re.I)
LI = re.compile(r'\n *<li>([^\n]*?)</li>')
for f in sorted(glob.glob('tour-*.html')):
    i = f[5:-5]; hill = i in MOUNTAIN; s = open(f, encoding='utf8').read()
    day = 'Breakfast and dinner' if hill else 'Breakfast'
    for a, b in PROSE: s = s.replace(a, b)
    a = s.index('class="inc-exc-incl"'); x = s.index('class="inc-exc-excl"'); e = s.index('</ul>', x)
    days, inc, exc, rest = s[:a], s[a:x], s[x:e], s[e:]
    def d(m):
        t = m[1]
        if t in ('Breakfast', 'Breakfast and dinner', 'Dinner') and (hill or t == 'Breakfast'): return m[0]
        if KEEP.search(t) or not MEAL.search(t) or '<' in t: return m[0]
        if re.match(r'all (vegetarian )?meals', t, re.I):
            return '' if i == 'tirupati' and 'temple protocol' in t else m[0].replace(t, day)   # Tirupati: arrival day
        return m[0].replace(t, 'Dinner') if hill and 'dinner' in t.lower() else ''
    days = LI.sub(d, days)
    line = 'Breakfast, lunch and dinner, vegetarian' if i in FULL else 'Breakfast and dinner, vegetarian' if hill else 'Daily breakfast, vegetarian'
    hits = [m for m in LI.finditer(inc) if re.match(r'(all breakfasts|all meals|breakfast and dinner|breakfast, lunch|daily breakfast)', m[1], re.I)]
    assert len(hits) == 1, (f, hits)
    inc = inc.replace(f'<li>{hits[0][1]}</li>', f'<li>{line}</li>')
    exc = re.sub(r'\n *<li>(Lunch and dinner|Lunch)</li>', '', exc)
    exc = exc.replace('<li>Any meals or activities not specified</li>', '<li>Any activities not specified</li>').replace('<li>Any meals or visits not specified</li>', '<li>Any visits not specified</li>')
    exc = re.sub(r'\n *<li>Any meals not specified in the day-by-day itinerary</li>', '', exc)
    if i not in FULL: exc = exc.replace('<ul>', '<ul>\n            <li>' + ('Lunch' if hill else 'Lunch and dinner') + '</li>', 1)
    open(f, 'w', encoding='utf8').write(days + inc + exc + rest)
for p in ('faq.html', 'tools/pages/faq.html'):
  s = open(p, encoding='utf8').read()
  NEW = 'Breakfast is included on every yatra, and dinner too on our mountain yatras. Kailash Mansarovar and Adi Kailash include lunch as well. Other meals are your own to choose, and are not in the price. The food we arrange is vegetarian, and we can arrange sattvic, Jain and no onion{}garlic meals if you tell us in advance.'
  s = s.replace('dinner too on our mountain yatras. Other meals', 'dinner too on our mountain yatras. Kailash Mansarovar and Adi Kailash include lunch as well. Other meals')
  for dash in ('–', '&ndash;'):
      s = s.replace(f'We arrange vegetarian meals throughout by default, and can accommodate sattvic, Jain, no onion{dash}garlic and other requirements.', NEW.format(dash))
  open(p, 'w', encoding='utf8').write(s)
print('meals set on all yatra pages')
