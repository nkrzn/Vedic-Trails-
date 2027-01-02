#!/usr/bin/env python3
"""Single source of truth for yatra 'From' prices and durations.

Edit yatras.csv, then run:  python3 tools/sync_yatras.py          (dry run report)
                            python3 tools/sync_yatras.py --write  (apply)
Every price/duration shown for a yatra anywhere on the site (tour page, homepage
cards, atlas rail, journeys finder, quiz results, 'also consider' cards, meta/OG
tags, JSON-LD) is rewritten from the CSV. Each occurrence is attributed to a
yatra by the nearest tour-<slug>.html / data-circuit / object key in context.
"""
import re, csv, glob, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
Y = {r['slug']: r for r in csv.DictReader(open('yatras.csv'))}
ALIAS = {'south': 'tamil-nadu'}  # homepage atlas circuit keys
def fmt(n):
    s = str(int(n))
    if len(s) <= 3: return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2: parts.insert(0, head[-2:]); head = head[:-2]
    if head: parts.insert(0, head)
    return ','.join(parts) + ',' + tail  # Indian grouping: 1,24,999
REF = re.compile(r"tour-([a-z-]+)\.html|data-circuit=\"([a-z-]+)\"|^\s*'([a-z-]+)'\s*:\s*\{|\"id\":\"([a-z-]+)\"")
PRICE = re.compile(r'₹(\d{1,2},\d{3}|\d,\d\d,\d{3})(?!\s*[–-]\s*₹)')
DUR = re.compile(r'\d+N\s*·\s*\d+D')
PRICE_CTX = re.compile(r'price|Price|From|"p[d]?":|priceFrom|/ person|offers|og:|twitter:|<title>|description')
def slug_for(lines, i, own):
    # same line: take the ref nearest the match (handled by caller) ; else look back
    for j in range(i, max(-1, i - 30), -1):
        refs = [next(g for g in m.groups() if g) for m in REF.finditer(lines[j])]
        refs = [ALIAS.get(r, r) for r in refs if ALIAS.get(r, r) in Y]
        if refs:
            return refs[-1] if j != i else None
        if j < i and ('<a ' in lines[j] or 'class="tour-card"' in lines[j] or 'card' in lines[j] and '<div class=' in lines[j] and j < i - 0 and 'card-' not in lines[j]):
            return own  # reached the start of an unlinked card: not ours to attribute
    return own
def process(path, write):
    own = path[5:-5] if path.startswith('tour-') else None
    lines = open(path).read().split('\n'); changes = []
    for i, line in enumerate(lines):
        if not (PRICE.search(line) or DUR.search(line)): continue
        if 'level-price' in line or 'data-price' in line: continue  # tools/levels.py owns these
        if '–' in line and line.count('₹') >= 2: continue  # range labels
        # same-line attribution: JSON objects with many tours per line
        def attribute(pos):
            best = None
            for m in REF.finditer(line):
                g = ALIAS.get(next(x for x in m.groups() if x), None) or next(x for x in m.groups() if x)
                if g in Y: best = (abs(m.start() - pos), g) if best is None or abs(m.start() - pos) < best[0] else best
            if best: 
                # for "id":... objects, the owning id precedes the value within the same {...}
                seg_start = line.rfind('{', 0, pos)
                ids = [ALIAS.get(next(x for x in m.groups() if x), next(x for x in m.groups() if x)) for m in REF.finditer(line[seg_start:pos])] if seg_start >= 0 else []
                ids = [x for x in ids if x in Y]
                if ids: return ids[0]
                after = [ALIAS.get(next(x for x in m.groups() if x), next(x for x in m.groups() if x)) for m in REF.finditer(line[pos:line.find('}', pos) if line.find('}', pos) > 0 else None])]
                after = [x for x in after if x in Y]
                return after[0] if after else best[1]
            return slug_for(lines, i, own)
        def rp(m):
            if int(m.group(1).replace(',', '')) < 10000 and not re.search(r'(From |"pd":"|booking-price">|value price"><em>|"price": ?"?|price(?:From)?: .)$', line[:m.start()]): return m.group(0)
            if not PRICE_CTX.search(line) and 'also-card' not in line and 'tour-card' not in line: return m.group(0)
            s = attribute(m.start())
            if not s or not Y[s]['from_price_inr']: return m.group(0)
            new = '₹' + fmt(Y[s]['from_price_inr'])
            if new != m.group(0): changes.append((i + 1, s, m.group(0), new))
            return new
        def rd(m):
            s = attribute(m.start())
            if not s: return m.group(0)
            if 'meta' not in line and 'duration' not in line and '<title>' not in line and 'og:' not in line and 'twitter:' not in line and 'description' not in line and '"dur"' not in line and 'hero-meta' not in line and '<strong>' not in line and 'atlas-rail' not in line and '<span>' not in line:
                return m.group(0)
            new = Y[s]['duration']
            if new != m.group(0).replace('·', ' · ').replace('  ', ' ') and new != m.group(0): changes.append((i + 1, s, m.group(0), new))
            return new if m.group(0) != new else m.group(0)
        line2 = PRICE.sub(rp, line); line2 = DUR.sub(rd, line2) if True else line2
        # keep numeric "p": field in sync
        line2 = re.sub(r'("id":"([a-z-]+)"[^{}]*?"p":)(\d+)', lambda m: m.group(1) + ((Y[m.group(2)]['from_price_inr'] or '0') if m.group(2) in Y else m.group(3)), line2)
        line2 = re.sub(r'("id":"([a-z-]+)"[^{}]*?"dd":)(\d+)', lambda m: m.group(1) + (Y[m.group(2)]['duration'].split('· ')[1].rstrip('D') if m.group(2) in Y else m.group(3)), line2)
        lines[i] = line2
    if write and changes: open(path, 'w').write('\n'.join(lines))
    return changes
if __name__ == '__main__':
    write = '--write' in sys.argv; total = 0
    for p in sorted(glob.glob('*.html')):
        for c in process(p, write):
            total += 1; print(f"{p}:{c[0]}  [{c[1]}]  {c[2]} -> {c[3]}")
    print(f"\n{total} change(s) {'applied' if write else 'pending (dry run)'}")
