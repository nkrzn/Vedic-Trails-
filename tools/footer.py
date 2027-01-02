#!/usr/bin/env python3
"""Puts the one footer (tools/pages/_footer.html) on every page and keeps the header readable above it. Safe to re-run; run it last but for seo.py."""
import glob, os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FOOT = open('tools/pages/_footer.html', encoding='utf8').read().strip()
LINK = '<link rel="stylesheet" href="/footer.css">\n'
n = 0
for f in sorted(glob.glob('*.html')):
    s = open(f, encoding='utf8').read()
    if LINK not in s: s = s.replace('</head>', LINK + '</head>', 1)
    # the header's readable state: pages with no scroll script of their own start in it
    if "classList.add('scrolled')" not in s: s = s.replace('<nav id="vt-nav">', '<nav id="vt-nav" class="scrolled">')
    found = re.findall(r'<footer.*?</footer>', s, re.S); assert len(found) <= 1, f
    if found: s = s.replace(found[0], FOOT)
    else:  # after the page's content, before its closing scripts
        end = s.rindex('</body>'); tail = end
        while True:
            m = re.search(r'(<script\b(?:(?!</script>).)*</script>|<!--(?:(?!-->).)*-->)\s*\Z', s[:tail], re.S)
            if not m: break
            tail = m.start()
        s = s[:tail].rstrip() + '\n\n' + FOOT + '\n\n' + s[tail:]
    open(f, 'w', encoding='utf8').write(s); n += 1
print(n, 'pages carry the footer')
