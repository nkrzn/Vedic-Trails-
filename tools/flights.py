#!/usr/bin/env python3
"""Puts one flight note on every yatra page, below What's Included. Safe to re-run.
Run it after tools/new_yatras.py. Flights are never in a price; only the two
helicopter yatras include helicopter flights."""
import glob, os, re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NEED = {
 'jyotirlinga': 'Aurangabad to Indore, Indore to Diu, Jamnagar to Varanasi, Varanasi to Deoghar, Deoghar to Hyderabad, Hyderabad to Chennai, Chennai to Madurai, and Madurai to Dehradun',
 'puri-rameswaram': 'Bhubaneswar to Madurai, and Madurai to Ahmedabad',
 'ramayana': 'Prayagraj to Nashik, Nashik to Hubli, and Hubli to Madurai',
 'krishna': 'Delhi to Jamnagar',
 'shakti': 'Kolkata to Varanasi, Varanasi to Guwahati, and Guwahati to Chandigarh',
 'nepal': 'Pokhara to Jomsom',
 'gujarat-mp-jyotirlingas': 'Ahmedabad to Indore, which can also be done by train',
}
HELI = {'char-dham-helicopter', 'kedarnath-badrinath-helicopter'}
n = 0
for f in sorted(glob.glob('tour-*.html')):
    i = f[5:-5]; s = open(f, encoding='utf8').read()
    s = re.sub(r'\n *<p class="flight-note">.*?</p>', '', s, flags=re.S)
    if i in HELI: t = "The helicopter flights in this plan are included. We can quote your flights to and from Dehradun separately, at the day's fare."
    elif i in NEED:
        one = ' and ' not in NEED[i] and ',' not in NEED[i].replace(', which', '')
        t = f"This yatra needs {'this internal flight' if one else 'these internal flights'}: {NEED[i]}. " + ("We quote it" if one else "Some need a change of plane. We quote them") + " separately at the day's fare."
    else: t = "This yatra needs no internal flights. We can quote flights to the start and from the end separately, at the day's fare."
    k = s.index('class="inc-exc-excl"'); e = s.index('    </section>', k)
    s = s[:e] + f'      <p class="flight-note"><strong>{"Plane tickets" if i in HELI else "Flights"} are not included.</strong> {t}</p>\n' + s[e:]
    open(f, 'w', encoding='utf8').write(s); n += 1
print(n, 'pages carry a flight note')
