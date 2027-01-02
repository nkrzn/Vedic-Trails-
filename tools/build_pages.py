#!/usr/bin/env python3
"""Builds the simple content pages (about, faq, legal) from tools/pages/*.html
fragments, using stories.html's head + nav so they match the site exactly.
Run: python3 tools/build_pages.py"""
import os, re, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
shell = open('stories.html').read()
head_nav = shell[:shell.index('<div class="stories-header">')]
CSS = open('tools/pages/_page.css').read()
FOOT = open('tools/pages/_footer.html').read()
for frag in sorted(glob.glob('tools/pages/[!_]*.html')):
    name = os.path.basename(frag); src = open(frag).read()
    meta = dict(re.findall(r'<!--\s*(\w+):\s*(.*?)\s*-->', src))
    body = re.sub(r'<!--\s*\w+:.*?-->\n?', '', src)
    h = head_nav
    h = re.sub(r'<title>.*?</title>', f"<title>{meta['title']} · Vedic Trails</title>", h)
    h = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{meta["description"]}"', h)
    h = re.sub(r'<meta property="og:title" content="[^"]*"', f'<meta property="og:title" content="{meta["title"]} · Vedic Trails"', h)
    h = re.sub(r'<meta property="og:description" content="[^"]*"', f'<meta property="og:description" content="{meta["description"]}"', h)
    if name == '404.html': h = h.replace('<head>', '<head>\n<base href="/">', 1)  # shown at any address, so links start from the top
    i = h.rindex('</style>'); h = h[:i] + CSS + '\n' + h[i:]
    open(name, 'w').write(h + body + FOOT + '\n</body>\n</html>\n')
    print('built', name)
