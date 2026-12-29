// Auswertung des Spielstands: Bilanz, Standorte, Engpässe, Ziele, Empfehlungen.
// Machine-Felder: 0 Art (p/e/g), 1 Klasse, 2-4 Position (m), 5 Rezept/Rohstoff/Brennstoff, 6 Takt, 7 Boost,
// 8 Auslastung (-1 = unbekannt), 9 Stromnetz, 10 Status, 11 fehlendes Teil, 12 MW, 13 Rate, 14 Reinheit, 15 Knoten
const Core = (() => {
  const RES = typeof RESEARCH !== 'undefined' ? RESEARCH : require('./research.js');
  const PHASES = [null,
    { n: 'Distribution Platform', c: { SpaceElevatorPart_1: 50 }, u: 'Tier 3 und 4' },
    { n: 'Construction Dock', c: { SpaceElevatorPart_1: 1000, SpaceElevatorPart_2: 1000, SpaceElevatorPart_3: 100 }, u: 'Tier 5 und 6' },
    { n: 'Main Body', c: { SpaceElevatorPart_2: 2500, SpaceElevatorPart_4: 500, SpaceElevatorPart_5: 100 }, u: 'Tier 7 und 8' },
    { n: 'Propulsion', c: { SpaceElevatorPart_7: 500, SpaceElevatorPart_6: 500, SpaceElevatorPart_8: 250, SpaceElevatorPart_9: 100 }, u: 'Tier 9' },
    { n: 'Assembly', c: { SpaceElevatorPart_9: 1000, SpaceElevatorPart_10: 1000, SpaceElevatorPart_12: 256, SpaceElevatorPart_11: 200 }, u: 'den Abschluss des Projekts' }];
  // Reihenfolge = Empfehlung, Text = Begründung
  const WHY = {
    '1-2': 'Splitter und Merger: ohne sie keine verzweigten Bänder', '1-1': 'Fundamente machen jede spätere Fabrik gerade und erweiterbar', '1-3': 'schaltet den MAM und damit die Forschung frei',
    '2-1': 'Assembler und Smart Plating, Pflicht für den Weltraumaufzug', '3-2': 'Bänder mit 120 pro Minute', '2-5': 'Überschuss versenken und Coupons sammeln', '2-2': 'Kettensäge und fester Biobrennstoff', '2-3': 'schneller durchs Gelände',
    '3-1': 'Kohlestrom läuft ohne Nachfüllen von Hand', '3-4': 'Stahl, Grundlage für fast alles ab Tier 4', '4-1': 'Motoren, Stahlbetonträger und Miner Mk.2', '5-3': 'Bänder mit 270 pro Minute', '4-3': 'Energiespeicher und Strommasten für weite Strecken',
    '4-5': 'Blaupausen sparen dir Wiederholungen', '3-3': 'Traktoren für entfernte Standorte', '4-4': 'Hypertubes für kurze Wege', '4-2': 'bessere Nahkampfwaffe',
    '5-1': 'Öl: Plastik, Gummi, Leiterplatten', '5-2': 'Manufacturer, Computer und Heavy Modular Frame', '5-5': 'Treibstoffgeneratoren mit 250 MW je Stück', '6-1': 'Bänder mit 480 pro Minute', '6-3': 'Züge für große Mengen über weite Strecken', '6-5': 'Rohre mit 600 m³ pro Minute',
    '5-4': 'Flüssigkeiten abfüllen und transportieren', '6-2': 'Jetpack: Bauen in der Höhe', '6-7': 'Signale, sobald mehrere Züge fahren', '6-6': 'größere Blaupausen',
    '7-1': 'Aluminium, Grundlage für Tier 7 und 8', '7-2': 'Bänder mit 780 pro Minute', '7-5': 'Blender, Batterien und Supercomputer', '8-3': 'Hoverpack: frei schweben am Stromnetz', '7-3': 'Schutzanzug, Pflicht vor Uran', '8-2': 'Stickstoff, Kühlsysteme und Fused Modular Frame',
    '7-4': 'Drohnen für kleine Mengen über weite Strecken', '8-1': 'Kernkraft mit 2.500 MW je Kraftwerk', '8-4': 'Miner Mk.3 und Turbomotoren', '8-5': 'Teilchenbeschleuniger und Nuclear Pasta',
    '9-1': 'Converter und SAM-Verarbeitung', '9-2': 'Quantum Encoder für die letzten Projektteile', '9-4': 'Ballistic Warp Drive und Portale', '9-5': 'Bänder mit 1.200 pro Minute', '9-3': 'die größten Blaupausen'
  };
  const ORDER = Object.keys(WHY), TIER = [2, 4, 6, 8, 9, 9, 9];
  const PUR = [1, .5, 1, 2], BELT = [0, 60, 120, 270, 480, 780, 1200];
  const ST = ['voll', 'ohne Material', 'gedrosselt', 'pausiert', 'ohne Rezept', 'ohne Strom'];
  const LIMIT = { OreIron: 92100, OreCopper: 36900, Stone: 69900, Coal: 42300, OreGold: 15000, LiquidOil: 12600, RawQuartz: 13500, Sulfur: 10800, OreBauxite: 12300, OreUranium: 2100, NitrogenGas: 12000, SAM: 10200 };
  const rawCost = { Water: .001 }; for (const i in LIMIT) rawCost[i] = 1e4 / LIMIT[i];
  for (const i of ['Leaves', 'Wood', 'Mycelia', 'HogParts', 'SpitterParts', 'StingerParts', 'HatcherParts', 'Crystal', 'Crystal_mk2', 'Crystal_mk3']) rawCost[i] = 50;

  const rate = (m, pur) => m[13] * (m[0] === 'e' && !m[14] && pur?.[m[15]] ? PUR[pur[m[15]]] : 1);
  const stock = s => { const r = {}; for (const src of [s.store, s.depot, s.player]) for (const i in src) r[i] = (r[i] || 0) + src[i]; return r; };

  // Bilanz je Teil und Minute: max = alle Maschinen voll ausgelastet, ist = gemessene Auslastung
  function balance(GD, machines, pur) {
    const b = {}, B = i => b[i] ||= { pm: 0, pi: 0, cm: 0, ci: 0, starve: 0, makers: 0, users: 0 };
    for (const m of machines) {
      if (m[10] > 2) continue;
      const u = m[8] < 0 ? 1 : m[8];
      if (m[0] === 'e' && m[5]) { const r = rate(m, pur), x = B(m[5]); x.pm += r; x.pi += r * u; x.makers++; }
      if (m[0] === 'p' && GD.recipes[m[5]]) {
        const R = GD.recipes[m[5]], k = 60 / R.t * m[6];
        for (const i in R.o) { const x = B(i); x.pm += R.o[i] * k * m[7]; x.pi += R.o[i] * k * m[7] * u; x.makers++; }
        for (const i in R.i) { const x = B(i); x.cm += R.i[i] * k; x.ci += R.i[i] * k * u; x.users++; }
      }
      if (m[0] === 'g' && m[10] === 0 && GD.items[m[5]]?.e) {
        const x = B(m[5]), v = m[12] * 60 / GD.items[m[5]].e; x.cm += v; x.ci += v; x.users++;
        const w = m[1] === 'GeneratorCoal' ? .6 : m[1] === 'GeneratorNuclear' ? .096 : 0;
        if (w) { const y = B('Water'); y.cm += m[12] * w; y.ci += m[12] * w; y.users++; }
      }
      if (m[10] === 1 && m[11]) B(m[11]).starve++;
    }
    return b;
  }

  function depths(GD) { // Fertigungstiefe über Standardrezepte
    const d = {}; for (const i in rawCost) d[i] = 0;
    for (let k = 0, ch = true; ch && k < 30; k++) { ch = false; for (const r of Object.values(GD.recipes)) if (!r.a) { const v = Math.max(...Object.keys(r.i).map(i => d[i] ?? 99)) + 1; if (v < 99) for (const o in r.o) if (d[o] === undefined || v < d[o]) { d[o] = v; ch = true; } } }
    return d;
  }

  // Standorte: Maschinen, die weniger als etwa 100 m auseinanderliegen, gehören zusammen
  function sites(GD, s, pur, dep) {
    const cell = new Map(), key = (x, y) => x + ',' + y, seen = new Set(), out = [];
    s.machines.forEach((m, i) => { const k = key(Math.floor(m[2] / 70), Math.floor(m[3] / 70)); (cell.get(k) || cell.set(k, []).get(k)).push(i); });
    for (const k0 of cell.keys()) {
      if (seen.has(k0)) continue;
      const q = [k0], ids = []; seen.add(k0);
      while (q.length) {
        const k = q.pop(), [x, y] = k.split(',').map(Number); ids.push(...cell.get(k));
        for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const n = key(x + a, y + c); if (cell.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
      }
      const ms = ids.map(i => s.machines[i]), b = balance(GD, ms, pur);
      const x = Math.round(ms.reduce((a, m) => a + m[2], 0) / ms.length), y = Math.round(ms.reduce((a, m) => a + m[3], 0) / ms.length);
      const outs = Object.keys(b).filter(i => b[i].pm - b[i].cm > .5 && b[i].pm > 0).sort((p, r) => (dep[r] || 0) - (dep[p] || 0) || b[r].pm - b[p].pm);
      const gen = ms.filter(m => m[0] === 'g'), st = [0, 0, 0, 0, 0, 0]; ms.forEach(m => st[m[10]]++);
      out.push({ id: x + '_' + y, x, y, ms, n: ms.length, b, outs, st, mw: gen.reduce((a, m) => a + (m[10] ? 0 : m[12]), 0), gen: gen.length > ms.length / 2 });
    }
    return out.sort((a, b) => b.n - a.n);
  }

  // Warum fehlt ein Teil? Folgt der Kette bis zur Ursache.
  function cause(GD, s, b, item, seen = []) {
    const makers = s.machines.filter(m => m[10] < 3 && (m[0] === 'e' ? m[5] === item : m[0] === 'p' && GD.recipes[m[5]]?.o[item]));
    if (!makers.length) return { k: 'none', item };
    const starving = makers.filter(m => m[10] === 1);
    if (starving.length >= makers.length / 2 && !seen.includes(item)) {
      const c = {}; starving.forEach(m => { c[m[11]] = (c[m[11]] || 0) + 1; });
      return cause(GD, s, b, Object.keys(c).sort((x, y) => c[y] - c[x])[0], [...seen, item]);
    }
    if (makers.filter(m => m[10] === 2).length >= makers.length / 2) return { k: 'way', item };
    return { k: 'few', item, gap: Math.max(0, b[item].cm - b[item].pm) };
  }
  function bottlenecks(GD, s, b) {
    const g = {};
    for (const i in b) if (b[i].starve) { const c = cause(GD, s, b, i), k = c.k + ':' + c.item; (g[k] ||= { ...c, n: 0, via: [] }).n += b[i].starve; g[k].via.push(i); }
    return Object.values(g).filter(x => GD.items[x.item] && rawCost[x.item] !== 50).sort((x, y) => y.n - x.n) // Gesammeltes ist kein Engpass;
  }

  const recipeSet = (GD, s) => {
    if (s.recipes?.length) return new Set(s.recipes);
    const r = new Set(['IngotIron', 'IronPlate', 'IronRod']);
    for (const m of [...GD.ms, ...GD.mam]) if (s.schem.includes(m.id)) m.r.forEach(x => r.add(x));
    for (const a in GD.alt) if (s.schem.includes(a)) GD.alt[a].forEach(x => r.add(x));
    return r;
  };
  const beltMk = s => ['9-5', '7-2', '6-1', '5-3', '3-2'].reduce((mk, id, i) => mk || (s.schem.includes(id) ? 6 - i : 0), 0) || 1;

  function analyze(GD, s, pur = {}) {
    const dep = depths(GD), bal = balance(GD, s.machines, pur), have = stock(s), rec = recipeSet(GD, s);
    const net = s.net[0] || { now: 0, max: 0, cap: 0, bat: 0, bio: 0, off: 0, id: 0 };
    return { dep, bal, have, rec, net, sites: sites(GD, s, pur, dep), jam: bottlenecks(GD, s, bal), belt: beltMk(s), makes: new Set([...rec].flatMap(r => Object.keys(GD.recipes[r].o))) };
  }

  const parts = (A, cost, paid = {}) => Object.entries(cost).map(([item, need]) => {
    const p = Math.min(need, paid[item] || 0), h = Math.min(need - p, Math.floor(A.have[item] || 0)), b = A.bal[item];
    return { item, need, paid: p, have: h, left: need - p - h, rate: b ? Math.max(0, b.pi - b.ci) : 0, made: !!b?.makers };
  });
  const prog = ps => ps.length ? ps.reduce((a, p) => a + (p.need - p.left) / p.need, 0) / ps.length : 1;

  // Alle Ziele, die beim aktuellen Stand Sinn ergeben
  function goals(GD, s, A) {
    const out = [], tut = GD.ms.filter(m => !m.t && !s.schem.includes(m.id));
    const push = (id, type, title, why, ps, x = {}) => out.push({ id, type, title, why, parts: ps, p: ps ? prog(ps) : 0, ...x });
    const ph = PHASES[s.done + 1];
    if (ph && !tut.length) push('phase:' + (s.done + 1), 'aufzug', `Weltraumaufzug Phase ${s.done + 1}: ${ph.n}`, 'öffnet ' + ph.u, parts(A, ph.c, s.target === s.done + 1 ? s.paid : {}));
    for (const m of tut.length ? tut.slice(0, 1) : GD.ms.filter(m => m.t && m.t <= TIER[s.done] && !s.schem.includes(m.id)).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)))
      push('ms:' + m.id, 'meilenstein', m.t ? `Tier ${m.t}: ${m.n}` : m.n, WHY[m.id] || 'schaltet frei: ' + m.u.slice(0, 3).join(', '), parts(A, m.c, s.paidOff[m.id]), { unlock: m.u });
    if (s.machines.length) {
      const n = A.net;
      if (n.max > 1 && n.cap < n.max * 1.15) push('power', 'strom', 'Stromnetz ausbauen', n.cap < n.now ? 'das Netz ist jetzt schon überlastet' : n.cap < n.max ? 'läuft alles gleichzeitig, fliegt die Sicherung' : 'weniger als 15 % Reserve', null, { p: Math.min(1, n.cap / (n.max * 1.15)) });
      for (const j of A.jam.slice(0, 6)) push('fix:' + j.k + ':' + j.item, 'engpass', { none: 'Fehlt ganz: ', way: 'Kommt nicht an: ', few: 'Zu wenig: ' }[j.k] + j.item, '', null, { jam: j, item: j.item });
    }
    const want = {}; for (const g of out) for (const p of g.parts || []) if (p.left > 0) want[p.item] = (want[p.item] || 0) + (g.type === 'aufzug' ? 5 : 1);
    for (const i of Object.keys(GD.items).filter(i => A.makes.has(i) && !GD.items[i].l && !A.bal[i]?.makers && !(i in rawCost) && !/^(Packaged|.*Fuel$|Biofuel|GenericBiomass|FluidCanister|GasTank|Cartridge|Nobelisk|Rebar|Spiked|Gunpowder)/.test(i)).sort((a, b) => (want[b] || 0) - (want[a] || 0) || (A.dep[a] || 0) - (A.dep[b] || 0)))
      push('auto:' + i, 'automatisieren', i, want[i] ? `wird für ${want[i] >= 5 ? 'den Weltraumaufzug' : 'offene Meilensteine'} gebraucht` : 'Rezept ist frei, aber keine Maschine stellt es her', null, { item: i, want: want[i] || 0 });
    for (const m of GD.mam) if (!s.schem.includes(m.id) && Object.keys(m.c).every(i => GD.items[i])) { const ps = parts(A, m.c); if (ps.every(p => !p.left)) push('mam:' + m.id, 'forschung', 'MAM: ' + m.n, 'alle Teile liegen bereit, falls der Knoten im Baum schon offen ist', ps); }
    return out;
  }

  // Ist ein gewähltes Ziel laut Spielstand erledigt?
  function isDone(GD, s, A, g) {
    const [t, ...r] = g.id.split(':'), v = r.join(':');
    if (t === 'phase') return s.done >= +v;
    if (t === 'ms' || t === 'mam') return s.schem.includes(v);
    if (t === 'power') return A.net.cap >= A.net.max * 1.15;
    if (t === 'fix') return !A.jam.some(j => 'fix:' + j.k + ':' + j.item === g.id);
    if (t === 'auto' || t === 'own') return (A.bal[g.item]?.pm || 0) >= (g.rate || .01);
    return false;
  }

  // Hauptrezept eines Teils: Standardrezept, das dieses Teil als erstes Produkt hat
  const MAIN = new Map();
  const mainRecipe = (GD, i) => {
    if (!MAIN.has(i)) { const c = Object.values(GD.recipes).filter(r => r.o[i] && !(Object.keys(r.i).some(x => /^Packaged/.test(x)) && Object.keys(r.o).length > 1) && r.m !== 'Converter'), first = r => Object.keys(r.o)[0] === i; MAIN.set(i, GD.recipes[i]?.o[i] && !GD.recipes[i].a ? GD.recipes[i] : c.find(r => !r.a && first(r)) || c.find(r => !r.a) || c.find(first)); }
    return MAIN.get(i);
  };
  const unlocker = (GD, i) => GD.ms.find(m => m.r.some(r => GD.recipes[r].o[i] && !GD.recipes[r].a)) || GD.mam.find(m => m.r.some(r => GD.recipes[r].o[i] && !GD.recipes[r].a));

  // Weg zum Ziel: alle Schritte in der Reihenfolge, in der sie möglich werden.
  // auto = Teil automatisieren (with = Zwischenteile, die auch noch fehlen), ms/mam = freischalten, lab = eingeplante Forschung, deliver = Aufzug beliefern
  // sel = Kennungen der Forschungen, die eingeplant werden sollen
  function route(GD, s, A, goal, sel) {
    const force = new Set();
    for (let k = 0; ; k++) { // Reicht das Lager nicht für alle Schritte zusammen, kommt die Herstellung als Schritt dazu
      const steps = plain(GD, s, A, goal, force, sel?.ids.size);
      if (sel) labs(GD, s, A, steps, sel);
      const miss = allocate(GD, A, steps).filter(i => !force.has(i));
      if (!miss.length || k > 5) return steps;
      miss.forEach(i => force.add(i));
    }
  }
  const collected = (GD, i) => rawCost[i] === 50 || (!(i in rawCost) && !mainRecipe(GD, i) && !Object.values(GD.recipes).some(r => r.o[i]));

  function plain(GD, s, A, goal, force, mam) {
    const steps = [], seen = new Set(), raw = i => i in rawCost;
    const made = i => !!A.bal[i]?.makers;
    const tight = items => { // vorhandene Zutaten, die unter Volllast schon jetzt nicht reichen
      const out = [], v = new Set(), go = i => { if (v.has(i) || raw(i)) return; v.add(i); const b = A.bal[i]; if (b?.makers && b.cm - b.pm > .5) out.push(i); Object.keys(mainRecipe(GD, i)?.i || {}).forEach(go); };
      items.forEach(go); return out;
    };
    const cost = ps => ps.forEach(p => { if (GD.items[p.item] && (p.left || force.has(p.item))) ensure(p.item); });
    const unlock = m => {
      const t = GD.ms.includes(m) ? 'ms' : 'mam', id = t + ':' + m.id;
      if (seen.has(id) || s.schem.includes(m.id)) return;
      seen.add(id);
      const ps = parts(A, m.c, s.paidOff[m.id]);
      cost(ps); steps.push({ id, k: t, m, parts: ps });
    };
    function ensure(i, child) { // liefert Zwischenteile, die in den übergeordneten Schritt gehören
      if (raw(i) || seen.has(i) || !GD.items[i] || collected(GD, i)) return [];
      seen.add(i);
      if (!A.makes.has(i)) { const u = unlocker(GD, i); if (u) unlock(u); }
      if (made(i)) return [];
      const r = mainRecipe(GD, i), sub = Object.keys(r?.i || {}).flatMap(x => ensure(x, true));
      if (child) return [...sub, i];
      steps.push({ id: 'auto:' + i, k: 'auto', item: i, with: sub, tight: tight([i]) });
      return [];
    }
    if (mam && !s.schem.includes('1-3')) unlock(GD.ms.find(m => m.id === '1-3')); // ohne Field Research kein MAM
    const [t, ...q] = goal.id.split(':'), v = q.join(':');
    if (t === 'phase') { const ps = parts(A, PHASES[+v].c, s.target === +v ? s.paid : {}); cost(ps); steps.push({ id: goal.id, k: 'deliver', parts: ps }); }
    else if (t === 'ms' || t === 'mam') unlock((t === 'ms' ? GD.ms : GD.mam).find(m => m.id === v));
    else if (t === 'auto' || t === 'own') { ensure(goal.item); if (t === 'own' && !steps.some(x => x.item === goal.item)) steps.push({ id: 'auto:' + goal.item, k: 'auto', item: goal.item, with: [], tight: tight([goal.item]), more: true }); }
    else steps.push({ id: goal.id, k: t === 'power' ? 'power' : 'fix', jam: goal.jam });
    return steps;
  }

  // Forschung einplanen: früh genug, um davon zu profitieren, aber erst, wenn alle Teile zu bekommen sind.
  // Je Bauschritt höchstens zwei Bäume, Wichtiges zuerst. Lange Einzelfertigung (über MAXH Maschinenstunden) wartet, bis das Teil automatisch läuft.
  const MAXH = 1, PER = 2;
  const openLabs = (GD, s) => GD.mam.filter(m => RES[m.id] && !s.schem.includes(m.id) && Object.keys(m.c).every(i => GD.items[i]));
  function labs(GD, s, A, steps, sel) {
    const inWay = new Set(steps.filter(x => x.k === 'mam').map(x => x.m.id)), all = openLabs(GD, s).filter(m => !inWay.has(m.id)), by = new Map(all.map(m => [m.id, m])), want = new Set();
    const add = id => { if (!by.has(id) || want.has(id)) return; want.add(id); for (const g of RES[id].n) if (!g.some(x => s.schem.includes(x) || want.has(x) || inWay.has(x))) add(g[0]); };
    all.forEach(m => sel.ids.has(m.id) && add(m.id));
    const know = new Set(A.makes), auto = new Set(Object.keys(A.bal).filter(i => A.bal[i].makers)), done = new Set(s.schem), GATE = { LiquidOil: '5-1', OreBauxite: '7-1', NitrogenGas: '8-2', OreUranium: '8-1' };
    const learn = m => m.r.forEach(r => Object.keys(GD.recipes[r].o).forEach(i => know.add(i)));
    const can = (i, v = new Set()) => { if (auto.has(i)) return true; if (i in rawCost) return !GATE[i] || done.has(GATE[i]); if (collected(GD, i)) return true; if (!know.has(i) || v.has(i)) return false; const n = new Set(v).add(i); return Object.keys(mainRecipe(GD, i)?.i || { '?': 1 }).every(x => can(x, n)); };
    const pool = { ...A.have }, hours = (i, n, d = 0) => { // Einzelfertigung auf einer Maschine je Teil
      const q = Math.max(0, n - (d ? 0 : pool[i] || 0)), r = !auto.has(i) && !(i in rawCost) && !collected(GD, i) && mainRecipe(GD, i);
      if (i in rawCost && rawCost[i] !== 50 && i !== 'Water' && !auto.has(i)) return q / 3600; // erst abbauen: ein Miner Mk.1 auf normalem Knoten
      return !r || d > 20 ? 0 : q / r.o[i] * r.t / 3600 + Object.keys(r.i).reduce((a, x) => a + hours(x, q * r.i[x] / r.o[i], d + 1), 0);
    };
    const effort = m => Object.entries(m.c).reduce((a, [i, n]) => a + hours(i, n), 0), pre = id => RES[id].n.every(g => g.some(x => done.has(x)));
    const parts1 = m => Object.keys(m.c).every(i => can(i)), cheap = m => RES[m.id].w === 1 || sel.must.has(m.id) || effort(m) <= MAXH;
    const mam = () => done.has('1-3'), book = m => { want.delete(m.id); done.add(m.id); learn(m); for (const i in m.c) pool[i] = Math.max(0, (pool[i] || 0) - m.c[i]); };
    const mk = ids => { const c = {}; ids.forEach(m => { for (const i in m.c) c[i] = (c[i] || 0) + m.c[i]; }); return { id: 'lab:' + ids[0].id, k: 'lab', list: ids, parts: parts(A, c) }; };
    const now = [], rank = (a, b) => RES[a].w - RES[b].w, out = [];
    // Was sofort aus dem Lager geht, kommt zuerst
    for (let ch = mam(); ch;) { ch = false; for (const id of [...want].sort(rank)) { const m = by.get(id); if (pre(id) && Object.entries(m.c).every(([i, n]) => (pool[i] || 0) >= n)) { book(m); now.push(m); ch = true; } } }
    if (now.length) out.push({ ...mk(now), now: true });
    const batch = tree => { // alles, was dieser Baum jetzt hergibt, auch hintereinander
      const got = [], d = new Set(done), kn = new Set(know);
      for (let ch = true; ch;) { ch = false; for (const id of [...want].sort(rank)) { const m = by.get(id); if (RES[id].t !== tree || got.includes(m) || !pre(id) || !parts1(m) || !cheap(m)) continue; got.push(m); done.add(id); learn(m); ch = true; } }
      const res = [...got]; done.clear(); d.forEach(x => done.add(x)); know.clear(); kn.forEach(x => know.add(x));
      return res;
    };
    const fill = (last, after) => { for (let n = 0; n < PER || last; n++) {
        const c = [...new Set([...want].map(id => RES[id].t))].map(batch).filter(g => g.length).sort((a, b) => Math.min(...a.map(m => RES[m.id].w)) - Math.min(...b.map(m => RES[m.id].w)) || a.reduce((q, m) => q + effort(m), 0) - b.reduce((q, m) => q + effort(m), 0));
        if (!c.length) break;
        c[0].forEach(book); out.push({ ...mk(c[0]), tree: RES[c[0][0].id].t, after });
    } };
    if (steps.length === 1 && mam()) fill(true, null);
    steps.forEach((x, k) => {
      out.push(x);
      if (x.m) { done.add(x.m.id); learn(x.m); }
      if (x.k === 'auto') [...x.with, x.item].forEach(i => { auto.add(i); know.add(i); });
      if (k >= steps.length - 1 || !mam()) return;
      fill(k === steps.length - 2, x);
    });
    steps.splice(0, steps.length, ...out);
    steps.later = [...want].map(id => { const m = by.get(id), miss = Object.keys(m.c).filter(i => !can(i)), wait = RES[id].n.filter(g => !g.some(x => done.has(x))).map(g => GD.mam.find(y => y.id === g[0])); return { m, miss, wait, h: miss.length || wait.length ? 0 : effort(m) }; });
  }

  // Lager der Reihe nach auf die Schritte verteilen und den Bedarf zusammenzählen. Liefert Teile, für die noch eine Herstellung fehlt.
  function allocate(GD, A, steps) {
    const pool = { ...A.have }, need = {}, lab = {}, autos = new Set(steps.filter(x => x.k === 'auto').map(x => x.item)), sub = new Set(steps.flatMap(x => x.with || [])), miss = new Set(), ex = { make: {}, craft: {}, get: {}, raw: {} }, plus = (o, i, n) => { o[i] = (o[i] || 0) + n; };
    const source = i => A.bal[i]?.makers || autos.has(i) || sub.has(i);
    const toRaw = (i, n, d = 0) => { const r = !(i in rawCost) && !collected(GD, i) && mainRecipe(GD, i); if (!r || d > 25) { if (i !== 'Water') plus(ex.raw, i, n); return; } for (const x in r.i) toRaw(x, n * r.i[x] / r.o[i], d + 1); };
    const forLab = (i, n) => { // aus der Produktion, einmalig herstellen oder sammeln
      if (source(i)) { plus(ex.make, i, n); plus(need, i, n); plus(lab, i, n); return; }
      const r = !(i in rawCost) && !collected(GD, i) && mainRecipe(GD, i);
      if (!r) { plus(ex.get, i, n); return; }
      plus(ex.craft, i, n);
      for (const x in r.i) { const q = n * r.i[x] / r.o[i], h = Math.min(q, pool[x] || 0); pool[x] = (pool[x] || 0) - h; if (q - h > 1e-6) forLab(x, q - h); }
    };
    for (const x of steps) {
      if (!x.parts) continue;
      for (const p of x.parts) {
        p.have = Math.min(p.need - p.paid, Math.floor(pool[p.item] || 0)); pool[p.item] = (pool[p.item] || 0) - p.have; p.left = p.need - p.paid - p.have;
        if (!p.left) continue;
        if (x.k === 'lab') { p.how = source(p.item) ? 'make' : p.item in rawCost || collected(GD, p.item) ? 'get' : 'craft'; forLab(p.item, p.left); toRaw(p.item, p.left); }
        else { plus(need, p.item, p.left); if (!source(p.item) && !(p.item in rawCost) && !collected(GD, p.item) && GD.items[p.item]) miss.add(p.item); }
      }
      x.p = prog(x.parts);
    }
    for (const x of steps) if (x.k === 'auto') { x.need = Math.ceil(need[x.item] || 0); x.lab = Math.ceil(lab[x.item] || 0); }
    steps.extra = ex;
    return [...miss];
  }

  function advice(GD, s, A, all) {
    const a = [], n = A.net, by = t => all.filter(g => g.type === t), num = x => Math.round(x).toLocaleString('de-DE');
    const ready = all.find(g => (g.type === 'meilenstein' || g.type === 'aufzug') && g.parts.length && g.parts.every(p => !p.left));
    if (n.max > 1 && n.cap < n.now) a.push({ g: 'power', h: 'Dein Netz ist überlastet.', t: `Es fehlen ${num(n.now - n.cap)} MW. Bau zuerst Strom, alles andere steht sonst still.` });
    if (ready) a.push({ g: ready.id, h: 'Du kannst sofort abliefern.', t: `Für „${ready.title}“ liegt alles bereit. Das ${ready.type === 'aufzug' ? 'öffnet' : 'bringt'}: ${ready.why.replace(/^öffnet /, '')}.` });
    if (n.max > 1 && n.cap >= n.now && n.cap < n.max) a.push({ g: 'power', h: 'Dein Strom reicht nur, weil Maschinen stehen.', t: `Unter Volllast brauchst du ${num(n.max)} MW, du hast ${num(n.cap)} MW.` });
    if (n.bio > n.cap / 2 && s.schem.includes('3-1')) a.push({ g: 'power', h: 'Steig auf Kohle um.', t: 'Mehr als die Hälfte deines Stroms kommt aus Biomasse, die du von Hand nachfüllst.' });
    const j = by('engpass')[0]; if (j && j.jam.n > 2) a.push({ g: j.id, jam: j.jam });
    if (s.drives) a.push({ h: `${s.drives} ${s.drives > 1 ? 'Festplatten warten' : 'Festplatte wartet'} im MAM.`, t: 'Wähle deine Alternativrezepte, der Planer rechnet danach mit ihnen.' });
    const m = by('meilenstein')[0]; if (m && m !== ready) a.push({ g: m.id, h: m.title, t: 'Lohnt sich als Nächstes: ' + m.why + '.' });
    const ph = by('aufzug')[0]; if (ph && ph !== ready) { const x = ph.parts.filter(p => p.left && !p.made); a.push({ g: ph.id, h: ph.title, t: x.length ? `${x.length} von ${ph.parts.length} Projektteilen stellst du noch nicht automatisch her.` : 'Alle Projektteile laufen. Jetzt zählt nur die Menge.' }); }
    const au = by('automatisieren')[0]; if (au?.want) a.push({ g: au.id, auto: au.item, t: au.why });
    if (s.coupons > 4) a.push({ h: `${s.coupons} Coupons sind noch nicht ausgegeben.`, t: 'Im AWESOME Shop bekommst du dafür Bauteile und Teile.' });
    return a;
  }
  return { PHASES, ST, BELT, rawCost, rate, stock, balance, analyze, goals, route, openLabs, unlocker, isDone, advice, parts, prog, recipeSet };
})();
if (typeof module !== 'undefined') module.exports = Core;
