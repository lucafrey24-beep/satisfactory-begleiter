"""Erzeugt js/data.json aus der data1.0.json von SatisfactoryTools (MIT, https://github.com/greeny/SatisfactoryTools).
Aufruf: python3 tools/build_data.py <pfad/zu/data1.0.json>"""
import json, re, sys
d = json.load(open(sys.argv[1]))
R, I, B, S = d['recipes'], d['items'], d['buildings'], d['schematics']
sh = lambda c: re.sub(r'^(Desc_|Recipe_|Schematic_)', '', c)[:-2] if c.endswith('_C') else c
auto = [r for r in R.values() if r['inMachine']]
used = {x['item'] for r in auto for x in r['ingredients'] + r['products']}
used |= {c['item'] for s in S.values() if s['type'] in ('EST_Milestone', 'EST_MAM', 'EST_Tutorial') for c in s['cost']}
used |= {f for g in d['generators'].values() for f in g['fuel']} | set(d['resources'])
out = {'items': {}, 'recipes': {}, 'ms': [], 'mam': [], 'alt': {}, 'bld': {}}
for c in sorted(used):
    i = I.get(c)
    if not i: continue
    o = {'n': i['name'], 's': i['stackSize'] // 1000 if i['liquid'] else i['stackSize']}
    if i['liquid']: o['l'] = 1
    if i['energyValue']: o['e'] = i['energyValue']
    if c in d['resources']: o['raw'] = 1
    out['items'][sh(c)] = o
for c, n in {'Desc_HardDrive_C': 'Hard Drive', 'BP_EquipmentDescriptorObjectScanner_C': 'Object Scanner'}.items():
    if c in used: out['items'].setdefault(sh(c), {'n': n, 's': 1})
for r in auto:
    m = r['producedIn'][0]
    mw = (r['minPower'] + r['maxPower']) / 2 if r['isVariablePower'] else B[m]['metadata']['powerConsumption']
    o = {'n': r['name'].replace('Alternate: ', ''), 't': r['time'], 'i': {sh(x['item']): x['amount'] for x in r['ingredients']},
         'o': {sh(x['item']): x['amount'] for x in r['products']}, 'm': sh(m), 'mw': mw}
    if r['alternate']: o['a'] = 1
    out['recipes'][sh(r['className'])] = o
nm = lambda c: (I.get(c) or B.get(c) or {}).get('name')
def unlocks(s):
    a = []
    for r in s['unlock']['recipes']:
        n = r in R and nm(R[r]['products'][0]['item'])
        if n and n not in a: a.append(n)
    return a
for s in S.values():
    e = {'id': sh(s['className']), 'n': s['name'], 'c': {sh(x['item']): x['amount'] for x in s['cost']}, 'u': unlocks(s),
         'r': [sh(r) for r in s['unlock']['recipes'] if r in R and R[r]['inMachine']]}
    if s['type'] in ('EST_Milestone', 'EST_Tutorial'): out['ms'].append({**e, 't': s['tier']})
    elif s['type'] == 'EST_MAM': out['mam'].append(e)
    elif s['type'] == 'EST_Alternate': out['alt'][e['id']] = e['r']
out['ms'].sort(key=lambda m: (m['t'], m['id']))
for b in B.values():
    p = b['metadata'].get('powerConsumption') or 0
    if p or b['metadata'].get('manufacturingSpeed') or 'Generator' in b['className']: out['bld'][sh(b['className'])] = {'n': b['name'], 'mw': p}
out['bld']['GeneratorGeoThermal'] = {'n': 'Geothermal Generator', 'mw': 0}
json.dump(out, open('js/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in out.items()})
