#!/usr/bin/env python3
"""Gives every photo on the site a set of sizes, so a phone fetches a phone-sized file. Safe to re-run; run it after the page builders and before seo.py."""
import glob, os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
Q, STEPS = 68, [480, 750, 1000, 1400, 2000]
TAG = re.compile(r'<img\b[^>]*?src="https://images\.unsplash\.com/(photo-[\w-]+)\?([^"]*)"[^>]*>', re.S)
def url(p, w): return f'https://images.unsplash.com/{p}?w={w}&q={Q}&auto=format&fit=crop'
def sizes(tag, top):
    # phones have very sharp screens; asking for a little under full width keeps files small with no visible loss
    if 'hero-photo"' in tag: return '(min-width:901px) 46vw, 75vw'
    if top >= 1800: return '(min-width:901px) 100vw, 75vw'
    if top >= 1400: return '(min-width:901px) 50vw, 65vw'
    return '(min-width:901px) 34vw, 65vw'
n = 0
for f in sorted(glob.glob('*.html')):
    s = open(f, encoding='utf8').read()
    def one(m):
        tag, p = m[0], m[1]
        top = max([int(x) for x in re.findall(r'data-max="(\d+)"', tag)] or [int(x) for x in re.findall(r'[?&]w=(\d+)', tag.replace('&amp;', '&'))])
        sz = sizes(tag, top)
        t = re.sub(r'\s(?:srcset|sizes|data-max)="[^"]*"', '', tag)
        steps = [w for w in STEPS if w <= max(top, 1000)]
        new = f'src="{url(p, min(steps[-1], 1400))}" data-max="{top}" srcset="{", ".join(f"{url(p, w)} {w}w" for w in steps)}" sizes="{sz}"'
        return re.sub(r'src="[^"]*"', lambda _: new, t, count=1)
    z = TAG.sub(one, s)
    if z != s: open(f, 'w', encoding='utf8').write(z); n += 1
print(n, 'pages had photos resized')
