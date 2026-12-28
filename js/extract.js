// Liest aus einem geparsten Spielstand nur das heraus, was der Begleiter braucht.
// Läuft im Worker (importScripts) und in Node (Tests).
const Extract = (() => {
  const short = p => { p = (p || '').split('.').pop(); return p.endsWith('_C') ? p.slice(0, -2).replace(/^(Desc_|Recipe_|Schematic_|Build_)/, '') : p; };
  const val = (o, k) => { const p = o.properties?.[k]; return p === undefined ? undefined : 'values' in p ? p.values : p.value; };
  const ref = (o, k) => val(o, k)?.pathName || '';
  const amount = s => [short(s.properties?.ItemClass?.value?.pathName), +(s.properties?.Amount?.value ?? s.properties?.amount?.value ?? 0)];
  const tail = n => n.split('.').pop();
  const MAKER = /^(ConstructorMk1|AssemblerMk1|ManufacturerMk1|SmelterMk1|FoundryMk1|OilRefinery|Packager|Blender|HadronCollider|Converter|QuantumEncoder)$/;
  const GEN = { GeneratorCoal: 75, GeneratorFuel: 250, GeneratorNuclear: 2500, GeneratorBiomass: 30, GeneratorBiomass_Automated: 30, GeneratorIntegratedBiomass: 20 };
  const EXT = { MinerMk1: 60, MinerMk2: 120, MinerMk3: 240, OilPump: 120, WaterPump: 120, FrackingExtractor: 60 };
  const PUR = [1, .5, 1, 2]; // unbekannt zählt als normal

  function run(save, GD) {
    const objs = [];
    for (const l of Object.values(save.levels)) for (const o of l.objects) objs.push(o);
    const by = new Map(objs.map(o => [o.instanceName, o]));
    const find = re => objs.find(o => re.test(o.typePath));
    const h = save.header;

    const inv = path => {
      const c = by.get(path), r = {};
      for (const s of c && val(c, 'mInventoryStacks') || []) {
        const p = s.properties || s, it = p.Item?.value ?? p.Item, n = +(p.NumItems?.value ?? p.NumItems ?? 0);
        const id = short(it?.itemReference?.pathName ?? it?.pathName ?? '');
        if (id && n) r[id] = (r[id] || 0) + (GD.items[id]?.l ? n / 1000 : n);
      }
      return r;
    };
    // Ab Spielstand-Version 60 fehlen die Verweise auf Inventare, die Bauteile hängen dann nur noch in der Komponentenliste
    const comp = (o, prop, name) => ref(o, prop) || o.components?.find(c => c.pathName.toLowerCase().endsWith('.' + name.toLowerCase()))?.pathName || `${o.instanceName}.${name}`;
    const allowed = path => { const a = by.get(path) && val(by.get(path), 'mAllowedItemDescriptors'); return a?.length === 1 ? short(a[0].pathName) : ''; };
    const add = (t, s) => { for (const k in s) t[k] = (t[k] || 0) + s[k]; };

    // Fortschritt
    const sm = find(/SchematicManager/), pm = find(/GamePhaseManager/), rm = find(/RecipeManager/), cs = find(/CentralStorageSubsystem/), rs = find(/ResearchManager/), sink = find(/ResourceSinkSubsystem/);
    const schem = (sm && val(sm, 'mPurchasedSchematics') || []).map(x => short(x.pathName));
    const paidOff = {};
    for (const s of sm && val(sm, 'mPaidOffSchematic') || []) {
      const c = {};
      for (const a of s.properties?.ItemCost?.values || []) { const [i, n] = amount(a); c[i] = n; }
      paidOff[short(s.properties?.schematic?.value?.pathName)] = c;
    }
    const num = s => { const m = /Phase_(\d)/.exec(s || ''); return m ? +m[1] : null; };
    let done = pm ? num(ref(pm, 'mCurrentGamePhase')) : null;
    const target = pm ? num(ref(pm, 'mTargetGamePhase')) : null, paid = {};
    if (done === null && target) done = target - 1;
    for (const a of pm && val(pm, 'mTargetGamePhasePaidOffCosts') || []) { const [i, n] = amount(a); paid[i] = n; }
    if (done === null) { // Spielstände vor 1.0 kennen keine Phasen-Objekte
      const t = Math.max(0, ...GD.ms.filter(m => schem.includes(m.id)).map(m => m.t));
      done = t > 8 ? 4 : t > 6 ? 3 : t > 4 ? 2 : t > 2 ? 1 : 0;
    }
    const recipes = [...new Set((rm && val(rm, 'mAvailableRecipes') || []).map(x => short(x.pathName)))].filter(r => GD.recipes[r]);
    const depot = {};
    for (const a of cs && val(cs, 'mStoredItems') || []) { const [i, n] = amount(a); if (i) depot[i] = n; }

    // Stromkreise: eingeschaltete Schalter verbinden zwei Kreise zu einem Netz
    const conn = new Map(), up = new Map(), parent = new Map(), sw = new Map();
    const root = x => { while (up.get(x) !== x) x = up.get(x); return x; };
    for (const o of objs) if (/FGPowerCircuit$/.test(o.typePath)) {
      const id = (val(o, 'mCircuitID') ?? up.size + 1e6) + 1; // 0 heißt bei uns: kein Netz
      up.set(id, id);
      for (const c of val(o, 'mComponents') || []) conn.set(c.pathName, id);
    }
    for (const [p, id] of conn) { const n = p.slice(0, p.lastIndexOf('.')); parent.set(n, id); if (/PowerSwitch/.test(n)) (sw.get(n) || sw.set(n, []).get(n)).push(id); }
    for (const [n, ids] of sw) { const o = by.get(n); if (o && val(o, 'mIsSwitchOn')) for (let i = 1; i < ids.length; i++) up.set(root(ids[i]), root(ids[0])); }
    const circuitOf = o => { const c = parent.get(o.instanceName); return c === undefined ? 0 : root(c); };

    // Gebäude
    const counts = {}, store = {}, player = {}, machines = [], net = {}, players = [], vehicles = {};
    const N = id => net[id] ||= { now: 0, max: 0, cap: 0, bat: 0, bio: 0, off: 0 };
    const purity = path => { // nur zufällig verteilte Welten (ab 1.2) speichern die Reinheit
      const o = by.get(path); if (!o) return ['', 0];
      const v = val(o, 'mPurityOverride'), rc = ref(o, 'mResourceClassOverride');
      return [rc ? short(rc) : '', { RP_Inpure: 1, RP_Impure: 1, RP_Normal: 2, RP_Pure: 3 }[v?.value ?? v] || 0];
    };
    for (const o of objs) {
      if (o.type === 'SaveComponent') continue;
      const k = short(o.typePath), t = o.transform?.translation || { x: 0, y: 0, z: 0 };
      const veh = /BP_(FreightWagon|Locomotive|DroneTransport|Truck|Tractor|FluidTruck|Explorer)_C$/.exec(o.typePath);
      if (veh) { vehicles[veh[1]] = (vehicles[veh[1]] || 0) + 1; continue; }
      if (/^Char_Player/.test(k)) { add(player, inv(comp(o, 'mInventory', 'inventory'))); players.push([Math.round(t.x / 100), Math.round(t.y / 100)]); continue; }
      if (!/Build_/.test(o.typePath)) continue;
      counts[k] = (counts[k] || 0) + 1;
      if (/^Storage(Container|Integrated|Player)|^CentralStorage/.test(k)) add(store, inv(comp(o, 'mStorageInventory', 'StorageInventory')));
      const c = circuitOf(o), bld = GD.bld[k];
      const clock = +(val(o, 'mCurrentPotential') ?? 1), boost = +(val(o, 'mCurrentProductionBoost') ?? 1);
      const md = +(val(o, 'mLastProductivityMeasurementDuration') ?? 0), mp = +(val(o, 'mLastProductivityMeasurementProduceDuration') ?? 0);
      const prod = md > 0 ? Math.min(1, mp / md) : -1;
      const pw = by.get(comp(o, 'mPowerInfo', 'powerInfo')); if (pw && c) N(c).now += +(val(pw, 'mTargetConsumption') ?? 0);
      const m = { t: '', k, x: Math.round(t.x / 100), y: Math.round(t.y / 100), z: Math.round(t.z / 100), r: '', clock, boost, prod, c, st: 0, w: '', mw: 0, rate: 0, p: 0, node: '' };
      const load = mw => mw * clock ** 1.321929 * boost ** 2, paused = val(o, 'mIsProductionPaused') === true;
      if (/^Generator/.test(k)) {
        const geo = k === 'GeneratorGeoThermal', node = ref(o, 'mExtractableResource');
        if (geo) { m.p = purity(node)[1]; m.node = tail(node); }
        m.t = 'g'; m.r = short(ref(o, 'mCurrentFuelClass')); m.mw = geo ? 200 * PUR[m.p] : (GEN[k] || 0) * clock;
        const has = geo || val(o, 'mHasFuelCached') === true || (val(o, 'mCurrentFuelAmount') || 0) > 0;
        m.st = !c ? 5 : has ? 0 : 1; if (!has) m.w = m.r;
        if (c) { const n = N(c); has ? n.cap += m.mw : n.off += m.mw; if (/Biomass/.test(k)) n.bio += m.mw; }
        machines.push(m); continue;
      }
      if (/^AlienPowerBuilding/.test(k) && c) N(c).cap += 500;
      if (/^PowerStorage/.test(k) && c) N(c).bat += +(val(o, 'mPowerStore') ?? 0);
      if (EXT[k]) {
        const node = ref(o, 'mExtractableResource'), [res, p] = purity(node), wasser = k === 'WaterPump', out = comp(o, 'mOutputInventory', 'OutputInventory');
        m.t = 'e'; m.p = wasser ? 2 : p; m.node = wasser ? '' : tail(node);
        m.r = wasser ? 'Water' : k === 'OilPump' ? 'LiquidOil' : res || Object.keys(inv(out))[0] || allowed(out);
        m.rate = EXT[k] * PUR[m.p] * clock; m.mw = load(bld?.mw || 0);
        m.st = paused ? 3 : !c && k !== 'FrackingExtractor' ? 5 : prod >= 0 && prod < .9 ? 2 : 0;
        if (c) N(c).max += m.mw;
        machines.push(m); continue;
      }
      if (MAKER.test(k)) {
        const r = short(ref(o, 'mCurrentRecipe')), R = GD.recipes[r];
        m.t = 'p'; m.r = r; m.mw = R ? load(R.mw) : 0;
        if (!r) m.st = 4; else if (paused) m.st = 3; else if (!c) m.st = 5;
        else if (prod >= 0 && prod < .9 && R) {
          const have = inv(comp(o, 'mInputInventory', 'InputInventory')), miss = Object.keys(R.i).filter(i => (have[i] || 0) < R.i[i]);
          m.st = miss.length ? 1 : 2;
          if (miss.length) m.w = miss.sort((a, b) => (have[a] || 0) / R.i[a] - (have[b] || 0) / R.i[b])[0];
        }
        if (c && r) N(c).max += m.mw;
        machines.push(m); continue;
      }
      if (bld?.mw && c) N(c).max += k === 'FrackingSmasher' ? load(bld.mw) : bld.mw;
    }
    const f = (x, d) => +(+x || 0).toFixed(d);
    return {
      v: 1, name: h.sessionName || '', file: h.saveName || save.name || '', sec: h.playDurationSeconds, date: +h.saveDateTime, build: h.buildVersion, sv: h.saveVersion, mods: h.modMetadata?.Mods?.length || 0,
      done, target, paid, schem: schem.filter(s => /^(Tutorial|\d-\d|Research_|Alternate)/.test(s)), active: sm ? short(ref(sm, 'mActiveSchematic')) : '', paidOff,
      recipes, store, depot, player, drives: (rs && val(rs, 'mUnclaimedHardDriveData') || []).length, coupons: sink ? +(val(sink, 'mNumResourceSinkCoupons') ?? 0) : 0,
      counts, vehicles, players,
      net: Object.entries(net).map(([id, n]) => ({ id: +id, now: f(n.now, 1), max: f(n.max, 1), cap: f(n.cap, 1), bat: f(n.bat, 1), bio: f(n.bio, 1), off: f(n.off, 1) })).filter(n => n.max > 1 || n.cap).sort((a, b) => b.max - a.max),
      machines: machines.map(m => [m.t, m.k, m.x, m.y, m.z, m.r, f(m.clock, 4), f(m.boost, 2), f(m.prod, 3), m.c, m.st, m.w, f(m.mw, 2), f(m.rate, 2), m.p, m.node])
    };
  }
  return { run };
})();
if (typeof module !== 'undefined') module.exports = Extract;
