#!/usr/bin/env python3
"""The two hotel levels, Premium and Classic, on every yatra that has both (levels = 2 in yatras.csv).
Same route, guide, darshan help and vehicle; only the hotels differ. A blank price shows "On request".
Mountain yatras and Tirupati have one level, because the stays there leave no real choice.
Safe to re-run; run it after hotels.py and sync_yatras.py. from_price_inr must be the lower of the two prices."""
import csv, os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LODGE = {'andhra', 'nepal'}
def inr(n):
    if not n: return 'On request'
    s = str(int(n)); h, t = s[:-3], s[-3:]; p = []
    while len(h) > 2: p.insert(0, h[-2:]); h = h[:-2]
    return '₹' + ','.join([h] + p + [t])
n = 0
for r in csv.DictReader(open('yatras.csv', encoding='utf8')):
    f = f"tour-{r['slug']}.html"; s = open(f, encoding='utf8').read(); i = r['slug']
    s = re.sub(r'\n*<!-- levels:start -->.*?<!-- levels:end -->\n*', '\n\n', s, flags=re.S)
    s = re.sub(r'\n *<li class="level-note">.*?</li>', '', s)
    if r['levels'] == '2':
        c, p = r['classic_inr'], r['premium_inr']; low = [int(x) for x in (c, p) if x]
        assert (r['from_price_inr'] or '0') == str(min(low, default=0)), ('from price is not the lower one', i)
        assert not (c and p) or int(p) > int(c), ('Premium must cost more than Classic', i)
        pick = 'Premium' if p or not c else 'Classic'
        where = ' where there are any' if i in LODGE else ''
        row = lambda name, price, text: f'''      <label class="level">
        <input type="radio" name="level" value="{name}" data-price="{inr(price)}"{' checked' if name == pick else ''}>
        <span class="level-name">{name}</span><span class="level-price{'' if price else ' ask'}">{inr(price)}</span>
        <span class="level-text">{text}</span>
      </label>
'''
        block = ('\n<!-- levels:start -->\n    <fieldset class="levels">\n      <legend>Choose your hotels</legend>\n'
                 + row('Premium', p, '4-star or heritage hotels' + where) + row('Classic', c, '3-star hotels' + where)
                 + '      <p class="levels-same">Same route, guide, vehicle and darshan help on both.</p>\n    </fieldset>\n<!-- levels:end -->\n')
        s, k = re.subn(r'(<div class="booking-price-meta">)[^<]*(</div>)\n*', lambda m: m[1] + 'Twin sharing, flights extra' + m[2] + '\n' + block + '\n', s); assert k == 1, f
        a, x = s.index('class="inc-exc-incl"'), s.index('class="inc-exc-excl"'); inc = s[a:x]
        def line(m):
            w = re.search(r' \([^)]*×[^)]*\)', m[0]); w = w[0] if w else ''
            named = re.search(r'<li>[^<]*(heritage|boutique|4-star|premium|haveli|sea-facing)[^<]*</li>', s[:a], re.I)
            return f'<li>{m[1]} nights on twin sharing, in 4-star or heritage hotels on Premium and 3-star hotels on Classic{where and ", where there are any"}{w}</li>' + (
                '\n            <li class="level-note">Hotels named in the day plan are for Premium. Classic stays nearby, in 3-star hotels</li>' if named else '')
        inc, k = re.subn(r'<li>(\d+) nights[^<]*</li>', line, inc, count=1); assert k == 1, f
        s = s[:a] + inc + s[x:]; n += 1
    open(f, 'w', encoding='utf8').write(s)
print(n, 'yatras offer Premium and Classic')
