(async () => {
  const VERSION = '2.1.1';
  const $ = s => document.querySelector(s), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (x, d = 0) => (+x || 0).toLocaleString('de-DE', { maximumFractionDigits: d }), r1 = x => nf(x, Math.abs(x) < 10 ? 2 : 1), pct = p => nf(Math.floor((p || 0) * 100)) + ' %';
  const GD = await (await fetch('js/data.json')).json(), KEY = 'satisfactory-begleiter';
  const fresh = () => ({ v: 1, at: 0, sum: null, demo: false, main: null, goals: [], tick: {}, plan: { t: [], alt: true, reuse: true, mode: 'mix', clock: 1, built: {} }, names: {}, pur: {}, site: {}, hours: 5, lab: { mode: 2, set: {} }, tr: { item: 'IronPlate', rate: 240, min: 6, kind: 'wagon' } });
  let S = fresh(), A, G, R, cloud = null, open = null, seg = { weg: 'weg', fabrik: 'jam', strom: 'netz', ziel: 'aufzug' }, q = '', lastView = '';
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v === 1) S = { ...S, ...x }; } catch {}

  // ---------- Speichern: im Browser, in der Claude-Version zusätzlich geräteübergreifend ----------
  let timer;
  const save = () => { S.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} clearTimeout(timer); timer = setTimeout(push, 1500); };
  const zip = async t => { const b = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const unzip = async t => new Response(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  async function push() { if (cloud) try { await cloud.set({ at: S.at, z: await zip(JSON.stringify(S)) }); } catch {} }
  async function sync() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]), id = await user?.id?.();
      if (!db || !id) return;
      const doc = db.doc(`data/users/${id}/state`), snap = await doc.get(); cloud = doc;
      if (snap.exists && snap.data().at > S.at) { S = { ...fresh(), ...JSON.parse(await unzip(snap.data().z)) }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} calc(); render(); } else if (S.at && !(snap.exists && snap.data().at === S.at)) push();
    } catch {}
  }

  // ---------- Namen und Texte ----------
  const nm = i => S.names[i] || GD.items[i]?.n || i, sn = m => S.names['S:' + m.id] || m.n, rn = r => S.names['R:' + r] || GD.recipes[r]?.n || r, bn = b => S.names['B:' + b] || GD.bld[b]?.n || b;
  const unit = i => GD.items[i]?.l ? ' m³' : '', mc = n => nf(n) + (n === 1 ? ' Maschine' : ' Maschinen');
  const ICON = { SmelterMk1: 'smelter', FoundryMk1: 'foundry', ConstructorMk1: 'constructor', AssemblerMk1: 'assembler', ManufacturerMk1: 'manufacturer', GeneratorCoal: 'coal', GeneratorFuel: 'fuel', GeneratorNuclear: 'nuclear', WaterPump: 'pump', OilPump: 'pump' };
  const ic = k => `<svg class="ic" aria-hidden="true"><use href="#ic-${ICON[k] || (/^Miner/.test(k) ? 'miner' : /Biomass/.test(k) ? 'biomass' : 'refinery')}"/></svg>`;
  const jamHead = j => ({ none: `${nm(j.item)} fehlt ganz`, way: `${nm(j.item)} kommt nicht an`, few: `Zu wenig ${nm(j.item)}` })[j.k];
  const jamText = j => ({ none: 'Keine laufende Maschine stellt dieses Teil her.', way: 'Das Teil wird hergestellt, kommt aber nicht überall an. Prüf Bänder, Splitter und volle Ausgänge.', few: j.gap > .05 ? `Unter Volllast fehlen ${r1(j.gap)}${unit(j.item)} pro Minute.` : 'Hergestellt wird genau so viel, wie verbraucht wird. Jeder Aussetzer fehlt sofort.' })[j.k];
  const title = g => g.type === 'automatisieren' ? nm(g.item) : g.type === 'eigen' ? `${r1(g.rate)} ${nm(g.item)} pro Minute` : g.type === 'aufzug' ? `Phase ${g.id.split(':')[1]}: ${Core.PHASES[+g.id.split(':')[1]].n}` : g.title.replace(/^Tier \d: |^MAM: /, '');
  const siteName = s => { const k = Object.keys(S.site).find(k => { const [x, y] = k.split('_').map(Number); return Math.hypot(x - s.x, y - s.y) < 120; }); return k ? S.site[k] : s.gen ? 'Kraftwerk' : s.outs[0] ? (s.outs[0] in Core.rawCost ? 'Rohstoffe: ' + s.outs.slice(0, 2).map(nm).join(', ') : nm(s.outs[0])) : 'Außenposten'; };
  const pos = s => `${nf(Math.abs(s.x))} m ${s.x < 0 ? 'West' : 'Ost'}, ${nf(Math.abs(s.y))} m ${s.y < 0 ? 'Nord' : 'Süd'}`;

  const demoData = demoSave(), sum = () => S.sum || demoData, has = () => !!S.sum || S.demo;
  const keep = g => ({ id: g.id, type: g.type, title: g.title, item: g.item, rate: g.rate, why: g.why });
  function calc() {
    A = Core.analyze(GD, sum(), S.pur); G = Core.goals(GD, sum(), A);
    const ok = S.main && !Core.isDone(GD, sum(), A, S.main) && (S.main.type === 'eigen' || G.some(g => g.id === S.main.id));
    const g = ok ? S.main : keep(G.find(g => g.type === 'aufzug') || G.find(g => g.type === 'meilenstein') || G[0] || { id: 'own:IronPlate', type: 'eigen', item: 'IronPlate', rate: 60 });
    S.main = g; R = Core.route(GD, sum(), A, live(g), labSel());
  }
  const labOn = m => S.lab.set[m.id] ?? RESEARCH[m.id].w <= S.lab.mode;
  const labSel = () => { const o = Core.openLabs(GD, sum()); return { ids: new Set(o.filter(labOn).map(m => m.id)), must: new Set(o.filter(m => S.lab.set[m.id]).map(m => m.id)) }; };
  const live = g => G.find(x => x.id === g.id) || g;
  const progress = g => { const l = live(g); return l.parts ? l.p : g.type === 'eigen' || g.type === 'automatisieren' ? Math.min(1, (A.bal[g.item]?.pm || 0) / (g.rate || 5)) : l.p || 0; };
  const nice = x => x <= 0 ? 5 : x < .5 ? Math.ceil(x * 10) / 10 : Math.ceil(x * 2) / 2;
  const waiting = () => sum().machines.filter(m => m[10] === 1).length;

  // ---------- Weg ----------
  const partRow = p => { const min = p.rate > .01 ? p.left / p.rate : 0; return `<div class="pt"><span>${esc(nm(p.item))}</span><span class="n">${nf(p.need - p.left)} / ${nf(p.need)}</span><div class="track"><i style="width:${(p.need - p.left) / p.need * 100}%"></i></div>${p.left ? `<small>${p.rate > .01 ? `${r1(p.rate)} pro Minute übrig, fertig in ${min > 90 ? nf(min / 60, 1) + ' Std.' : nf(Math.ceil(min)) + ' Min.'}` : p.how === 'get' ? 'Sammeln oder abbauen' : p.how === 'craft' ? 'Einmalig herstellen' : p.made ? 'Wird hergestellt, aber komplett weiterverbraucht' : 'Noch keine Produktion'}</small>` : ''}</div>`; };
  function stepHtml(x, i, first) {
    const on = !!S.tick[x.id], isOpen = !on && (open === x.id || (first && open === null)), left = x.parts?.filter(p => p.left) || [];
    const h = { auto: () => `${nm(x.item)} ${x.more ? 'ausbauen' : 'automatisieren'}`, ms: () => sn(x.m), mam: () => sn(x.m), lab: () => x.now ? 'Sofort forschen' : `Forschen: ${x.tree}`, deliver: () => 'Weltraumaufzug beliefern', power: () => 'Stromnetz ausbauen', fix: () => jamHead(x.jam) }[x.k]();
    const s = { auto: () => x.need ? `${nf(x.need)} Stück nötig${x.lab ? `, davon ${nf(x.lab)} für Forschung` : ''}${x.with.length ? `, dazu ${x.with.map(nm).join(', ')}` : ''}` : x.with.length ? `Dazu ${x.with.map(nm).join(', ')}` : 'Dauerhaft herstellen', ms: () => (x.m.t ? `Meilenstein, Tier ${x.m.t}` : 'HUB-Ausbau') + (left.length ? '' : ', alles liegt bereit'), mam: () => 'Forschung im MAM' + (left.length ? '' : ', alles liegt bereit'), lab: () => x.list.map(sn).join(', '), deliver: () => left.length ? `${left.length} von ${x.parts.length} Projektteilen fehlen` : 'Alles bereit zum Abliefern', power: () => `${nf(A.net.cap)} MW Leistung, ${nf(A.net.max)} MW Volllast`, fix: () => `${mc(x.jam.n)} ${x.jam.n > 1 ? 'warten' : 'wartet'}` }[x.k]();
    let b = '';
    if (isOpen) {
      if (x.k === 'auto') {
        const rate = suggest(x);
        b = `${x.need ? `<div class="sec"><span class="m">Fertig in</span><div class="seg ${first ? 'in' : ''}" role="group">${[2, 5, 10, 20].map(v => `<button data-a="hours" data-v="${v}" aria-pressed="${S.hours === v}">${v} Std.</button>`).join('')}</div></div>` : ''}
          ${x.tight.length ? `<div class="sec"><span class="m">Reicht jetzt schon nicht, vorher ausbauen:</span><div class="chips">${x.tight.slice(0, 5).map(i => `<button class="chip y tap" data-a="planItem" data-v="${esc(i)}">${esc(nm(i))}</button>`).join('')}</div></div>` : ''}
          <button class="btn p" data-a="planStep" data-v="${esc(x.id)}">Plan für ${r1(rate)} pro Minute</button>`;
      } else if (x.k === 'lab') b = `<div class="list bare">${x.list.map(m => `<div class="li"><div><h3>${esc(sn(m))}</h3><small>${esc(RESEARCH[m.id].why)}</small></div></div>`).join('')}</div><div>${x.parts.map(partRow).join('')}</div><button class="btn" data-a="seg" data-v="weg:lab">Forschungsplan ändern</button>`;
      else if (x.parts) b = `<div>${x.parts.map(partRow).join('')}</div>${x.m?.u.length ? `<small>Bringt ${x.m.u.slice(0, 6).map(esc).join(', ')}</small>` : ''}${left.length ? '' : '<p>Alles liegt im Lager oder in deinem Inventar.</p>'}`;
      else if (x.k === 'power') b = '<a class="btn p" href="#strom">Generatoren rechnen</a>';
      else b = `<p>${esc(jamText(x.jam))}</p><button class="btn p" data-a="planItem" data-v="${esc(x.jam.item)}">Plan für mehr ${esc(nm(x.jam.item))}</button>`;
    }
    return `<li class="st${isOpen ? ' open' : ''}${first ? ' first' : ''}${on ? ' tick' : ''}"><label class="hit"><input type="checkbox" class="d${first ? ' now' : ''}" data-a="tick" data-v="${esc(x.id)}"${on ? ' checked' : ''} aria-label="${esc(h)} erledigt"></label><div><button class="sh" data-a="open" data-v="${esc(x.id)}" aria-expanded="${isOpen}"><h3>${esc(h)}</h3><small>${esc(s)}</small>${x.parts && !on ? `<span class="pc n">${pct(x.p)}</span>` : ''}</button>${b ? `<div class="bd">${b}</div>` : ''}</div></li>`;
  }
  const suggest = x => nice((x.need || 0) / S.hours / 60);
  function vWeg() {
    const g = live(S.main), s = sum(), n = A.net, res = n.cap - n.max, w = waiting(), fi = R.findIndex(x => !S.tick[x.id]), all = G.filter(x => (x.type === 'meilenstein' || x.type === 'forschung') && x.parts.every(p => !p.left));
    const why = { aufzug: 'Öffnet ' + (Core.PHASES[+g.id.split(':')[1]]?.u || ''), meilenstein: g.why, automatisieren: 'Läuft danach von allein', eigen: 'Dein eigenes Ziel', forschung: 'Forschung im MAM' }[g.type] || g.why || '';
    const hints = [
      ...(n.max > 1 && n.cap < n.now ? [['strom', 'Netz überlastet', `Es fehlen ${nf(n.now - n.cap)} MW`, 'w']] : n.max > 1 && res < 0 ? [['strom', 'Strom reicht nicht für Volllast', `${nf(-res)} MW fehlen, wenn alles läuft`, 'w']] : []),
      ...A.jam.slice(0, 3).map(j => ['fabrik', jamHead(j), `${mc(j.n)} ${j.n > 1 ? 'warten' : 'wartet'}`, '']),
      ...all.filter(x => !R.some(y => y.id === x.id)).slice(0, 3).map(x => ['', (x.type === 'forschung' ? 'Forschbar: ' : 'Sofort abholbar: ') + title(x), 'Alle Teile liegen bereit', 'g']),
      ...(s.drives ? [['', `${nf(s.drives)} Festplatten im MAM`, 'Alternativrezept auswählen', 'g']] : []), ...(s.coupons > 4 ? [['', `${nf(s.coupons)} Coupons`, 'Im AWESOME Shop einlösen', '']] : [])];
    return `<section class="cover"><div class="plate"><div><p class="over">Dein Ziel</p><h1 tabindex="-1">${esc(title(g))}</h1><p>${esc(why)}</p></div>
        <ol class="gates" aria-label="Phasen des Weltraumaufzugs">${[1, 2, 3, 4, 5].map(k => `<li${k === s.done + 1 ? ' aria-current="step"' : ''}><i class="d ${k <= s.done ? 'on' : k === s.done + 1 ? 'now' : ''}"></i>Phase ${k}</li>`).join('')}</ol>
        <div><button class="btn l" data-a="goalSheet">Anderes Ziel</button></div></div>
      <button class="tile mint tap" data-a="goalSheet"><b>${pct(progress(S.main)).replace(' %', '<small style="font-size:.5em"> %</small>')}</b><span>vom Ziel geschafft</span></button>
      <a class="tile t2 tap" href="#${w ? 'fabrik' : 'strom'}" style="text-decoration:none;color:#fff">${w ? `<b>${nf(w)}</b><span>${w > 1 ? 'Maschinen warten' : 'Maschine wartet'} auf Material</span>` : `<b>${nf(res)}</b><span>MW Reserve</span>`}</a></section>
    <div class="seg" role="group" aria-label="Ansicht">${[['weg', 'Dein Weg'], ['lab', 'Forschungsplan']].map(([k, l]) => `<button data-a="seg" data-v="weg:${k}" aria-pressed="${seg.weg === k}">${l}</button>`).join('')}</div>
    ${seg.weg === 'lab' ? vLab() : `<div class="two"><section class="sec"><div class="row sp"><h2>Schritte</h2><span class="m n">${nf(R.filter(x => S.tick[x.id]).length)} von ${nf(R.length)}</span></div>
      ${R.length ? `<ol class="way">${R.map((x, i) => stepHtml(x, i, i === fi)).join('')}</ol>` : '<div class="card"><p>Dieses Ziel ist erreicht. Wähl ein neues.</p></div>'}</section>
      ${hints.length ? `<section class="sec"><h2>Nebenbei</h2><div class="list">${hints.slice(0, 6).map(([v, h, t, c]) => `<${v ? `a href="#${v}"` : 'div'} class="li" style="text-decoration:none;color:inherit"><div><h3>${esc(h)}</h3><small class="${c}">${esc(t)}</small></div></${v ? 'a' : 'div'}>`).join('')}</div></section>` : ''}</div>`}`;
  }

  // ---------- Forschungsplan ----------
  const stepName = x => ({ auto: () => `${nm(x.item)} automatisieren`, ms: () => sn(x.m), mam: () => sn(x.m) })[x.k]?.() || '';
  function vLab() {
    const L = R.filter(x => x.k === 'lab'), later = R.later || [], open = Core.openLabs(GD, sum()), inPlan = new Set([...L.flatMap(x => x.list), ...later.map(l => l.m), ...R.filter(x => x.k === 'mam').map(x => x.m)].map(m => m.id)), rest = open.filter(m => !inPlan.has(m.id)).sort((a, b) => RESEARCH[a.id].w - RESEARCH[b.id].w), ex = R.extra || {}, n = L.reduce((a, x) => a + x.list.length, 0);
    const row = (m, on, note = '') => `<label class="li sw"><div><h3>${esc(sn(m))}</h3><small>${esc(RESEARCH[m.id].why)}</small><small>${Object.entries(m.c).map(([i, v]) => `${nf(v)} ${esc(nm(i))}`).join(', ')}</small>${note ? `<small class="w">${esc(note)}</small>` : ''}</div><input type="checkbox" data-a="lab" data-v="${esc(m.id)}"${on ? ' checked' : ''} aria-label="${esc(sn(m))} einplanen"></label>`;
    const why = l => l.miss.length ? `Wartet auf ${l.miss.map(nm).join(', ')}` : l.wait.length ? `Erst nach ${l.wait.map(sn).join(', ')}` : `Kostet jetzt rund ${nf(l.h, 1)} Maschinenstunden Einzelfertigung. Lohnt sich, sobald die Teile automatisch laufen.`;
    const pace = (i, v) => { const x = A.bal[i]; if (!x?.pm) return ''; const h = v / (x.pi || x.pm) / 60; return `<small${x.pi ? '' : ' class="w"'}>${x.pi ? `Läuft mit ${nf(x.pi, 1)} pro Minute` : `Steht laut Spielstand still. Bei ${nf(x.pm, 1)} pro Minute`}${x.pi ? ', dauert' : ' dauert es'} ${h < 1 ? `${nf(Math.ceil(h * 60))} Min.` : `${nf(h, 1)} Std.`}</small>`; };
    const box = (k, h, o, note) => Object.keys(o || {}).length ? `<details id="ex-${k}"><summary class="sum"><span>${h}</span><span class="m n">${nf(Object.keys(o).length)} ${Object.keys(o).length === 1 ? 'Teil' : 'Teile'}</span></summary><small>${note}</small>${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<div class="bal"><span>${esc(nm(i))}${k === 'make' ? pace(i, v) : ''}</span><span class="n">${nf(Math.ceil(v))}${unit(i)}</span></div>`).join('')}</details>` : '';
    const blocks = []; for (const x of L) { const b = blocks.at(-1); if (b && !x.now && !b.now && b.after === x.after) b.g.push(x); else blocks.push({ now: x.now, after: x.after, g: [x] }); }
    const line = blocks.map(b => `<li class="st"><i class="d gate"></i><div><h3 class="when">${b.now ? 'Sofort, alles liegt bereit' : b.after ? `Nach „${esc(stepName(b.after))}“` : 'Vor dem Abliefern'}</h3>${b.g.map(x => `${x.tree ? `<p class="m tree">${esc(x.tree)}</p>` : ''}<div class="list">${x.list.map(m => row(m, true)).join('')}</div>`).join('')}</div></li>`).join('');
    return `<div class="two rev"><div><section class="sec"><div class="row sp"><h2>Wann du was erforschst</h2><span class="m n">${nf(n)} eingeplant</span></div>${line ? `<ol class="way plan">${line}</ol>` : `<div class="card"><p>${open.length ? 'Für dieses Ziel ist nichts eingeplant. Wähl einen anderen Umfang oder schalte unten einzelne Forschungen ein.' : 'Du hast alles erforscht.'}</p></div>`}</section>
      ${later.length ? `<section class="sec"><h2>Später</h2><div class="list">${later.map(l => row(l.m, true, why(l))).join('')}</div></section>` : ''}
      ${rest.length ? `<details class="card" id="labrest"><summary style="cursor:pointer;min-height:28px;font-weight:500">Nicht eingeplant (${nf(rest.length)})</summary><div class="list bare">${rest.map(m => row(m, false)).join('')}</div></details>` : ''}</div>
    <div><section class="sec"><h2>Umfang</h2><div class="seg" role="group" aria-label="Umfang der Forschung">${[[0, 'Keine'], [1, 'Wichtig'], [2, 'Empfohlen'], [3, 'Alles']].map(([v, l]) => `<button data-a="labMode" data-v="${v}" aria-pressed="${S.lab.mode === v && !Object.keys(S.lab.set).length}">${l}</button>`).join('')}</div></section>
      ${n ? `<section class="sec"><h2>Kommt oben drauf</h2><div class="card exs"><p class="m">So viel fehlt dir für die Forschung noch. Dein Lager ist abgezogen, die Mengen stecken schon in den Schritten.</p>${box('make', 'Aus der Produktion', ex.make, 'Läuft schon oder kommt als Schritt') + box('craft', 'Einmalig herstellen', ex.craft, 'Mit einer kurzen Einzelfertigung, vieles auch an der Werkbank') + box('get', 'Sammeln oder abbauen', ex.get, 'Kleine Mengen von Erkundungen mitbringen, für große lohnt ein Miner') || '<p>Nichts, alles liegt bereit.</p>'}${box('raw', 'Alles in Rohstoffen', ex.raw, 'Dieselben Mengen, bis zum Erz zurückgerechnet')}</div></section>` : ''}<p class="m">Eine Forschung dauert nur 3 Sekunden, es zählt also allein das Material. Eine Festplatten-Analyse belegt den MAM dagegen 10 Minuten: Forsch vorher. Zeigt der MAM einen Knoten noch gesperrt, erforsche zuerst den darüber.</p></div></div>`;
  }

  // ---------- Planer ----------
  function runPlan() {
    const P = S.plan, t = {}; for (const [i, r] of P.t) if (r > 0) t[i] = (t[i] || 0) + r;
    if (!Object.keys(t).length) return null;
    const rs = {}; A.rec.forEach(r => { if (P.alt || !GD.recipes[r].a) rs[r] = GD.recipes[r]; });
    const sup = {}; if (P.reuse) for (const i in A.bal) { const v = Math.min(A.bal[i].pm - A.bal[i].cm, A.bal[i].pi - A.bal[i].ci); if (v > .1 && !t[i]) sup[i] = v; }
    return Planner.plan({ recipes: rs, targets: t, supply: sup, rawCost: Core.rawCost, machineCost: { roh: .05, mix: 1, klein: 20 }[P.mode] });
  }
  const stepper = (id, v, min = 0, st = 1) => `<div class="step"><button data-a="dec" data-v="${id}" data-st="${st}" aria-label="Weniger">−</button><input id="${id}" type="number" inputmode="decimal" min="${min}" step="any" value="${+(+v).toFixed(3)}" aria-label="Menge"><button data-a="inc" data-v="${id}" data-st="${st}" aria-label="Mehr">+</button></div>`;
  function vPlaner() {
    const P = S.plan, r = runPlan(), chosen = `<section class="card">${P.t.map(([i, v], k) => `<div class="row sp wrap"><button class="btn" style="flex:1 1 150px;justify-content:flex-start" data-a="pick" data-v="${k}">${esc(nm(i))}</button><div class="row">${stepper('tr' + k, v)}<button class="btn x" data-a="tdel" data-v="${k}" aria-label="${esc(nm(i))} entfernen">Entfernen</button></div></div>`).join('')}<button class="btn wide" data-a="pick" data-v="new">Teil hinzufügen</button></section>`;
    const opt = `<details class="card"><summary style="cursor:pointer;min-height:28px;font-weight:500">Einstellungen</summary><div class="sec" style="margin-top:12px"><div class="seg" role="group" aria-label="Vorgehen">${[['mix', 'Ausgewogen'], ['roh', 'Rohstoffe sparen'], ['klein', 'Wenige Maschinen']].map(([k, l]) => `<button data-a="mode" data-v="${k}" aria-pressed="${P.mode === k}">${l}</button>`).join('')}</div><span class="m">Höchster Takt</span><div class="seg" role="group" aria-label="Höchster Takt">${[1, 1.5, 2, 2.5].map(c => `<button data-a="clock" data-v="${c}" aria-pressed="${P.clock === c}">${c * 100} %</button>`).join('')}</div><label class="sw"><span>Alternativrezepte nutzen</span><input type="checkbox" id="palt"${P.alt ? ' checked' : ''}></label><label class="sw"><span>Vorhandenen Überschuss einrechnen</span><input type="checkbox" id="preuse"${P.reuse ? ' checked' : ''}></label></div></details>`;
    if (!r) return `<section class="head"><p class="over">Planer</p><h1 tabindex="-1">Was willst du herstellen?</h1><p class="m">Gerechnet wird nur mit Rezepten, die du freigeschaltet hast.</p></section>${chosen}${opt}`;
    let mw = 0, cnt = 0; const belt = Core.BELT[A.belt], io = o => Object.entries(o).map(([i, v]) => `${r1(v)}${unit(i)} ${esc(nm(i))}`).join(', ');
    const rows = Planner.order(r.steps).map(s => { const m = Planner.machines(s.n, P.clock), out = Object.keys(s.out)[0], on = P.built[s.id]; mw += Planner.power(s.mw, m.count, m.clock); cnt += m.count;
      const many = Object.entries({ ...s.in, ...s.out }).filter(([i, v]) => !GD.items[i]?.l && v > belt).map(([i, v]) => `${Math.ceil(v / belt)} Bänder Mk.${A.belt} für ${esc(nm(i))}`);
      return `<li class="bp${on ? ' tick' : ''}"><label class="hit" style="margin-left:-8px"><input type="checkbox" class="d" data-a="built" data-v="${esc(s.id)}"${on ? ' checked' : ''} aria-label="${esc(nm(out))} gebaut"></label>${ic(s.m)}<h3><b class="n">${nf(m.count)} ×</b> ${esc(bn(s.m))}</h3><span class="n m">${nf(Math.max(1, m.clock * 100), m.clock < .1 ? 1 : 0)} %</span><small><span style="color:var(--text)">${io(s.out)}</span>${GD.recipes[s.id].a ? ` · ${esc(rn(s.id))}, alternativ` : ''}<br>aus ${io(s.in)}${many.length ? `<br><span class="w">${many.join(', ')}</span>` : ''}</small></li>`; }).join('');
    const free = A.net.cap - A.net.max, box = (h, o, note = '') => Object.keys(o).length ? `<section class="card"><h3>${h}</h3>${note ? `<small>${note}</small>` : ''}<div>${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<div class="bal"><span>${esc(nm(i))}</span><span class="n">${r1(v)}${unit(i)}</span></div>`).join('')}</div></section>` : '';
    const miss = Object.keys(r.missing);
    return `<section class="head"><p class="over">Planer</p><h1 tabindex="-1" class="vh">Planer</h1><p class="big">${nf(cnt)}</p><p>${cnt === 1 ? 'Maschine' : 'Maschinen'}, ${nf(mw)} MW zusätzlich. ${free < mw ? `<span class="w">Dein Netz hat bei Volllast ${free < 0 ? 'keine' : `nur ${nf(free)} MW`} Reserve.</span>` : `Dein Netz trägt das, ${nf(free)} MW sind frei.`}</p></section>
      <div class="two"><div>${miss.length ? `<section class="card" style="box-shadow:inset 0 0 0 1px var(--warn)"><h3>Noch nicht herstellbar</h3>${miss.map(i => { const u = Core.unlocker(GD, i); return `<div><span>${esc(nm(i))}, ${r1(r.missing[i])} pro Minute</span><br><small>${u ? 'Kommt mit ' + esc(u.t ? `Tier ${u.t}: ${u.n}` : u.t === 0 ? u.n : 'MAM: ' + u.n) : 'Kein freies Rezept'}</small></div>`; }).join('')}</section>` : ''}
        <section class="sec"><h2>Bauplan</h2>${rows ? `<ol class="list">${rows}</ol>` : '<div class="card"><p>Nichts zu bauen, dein Überschuss reicht.</p></div>'}</section></div>
      <div><section class="sec"><h2>Ziel pro Minute</h2>${chosen}${opt}</section>${box('Rohstoffe pro Minute', r.raw)}${box('Aus deinem Überschuss', r.reuse)}${box('Bleibt übrig', r.extra, 'Weiterverarbeiten oder versenken, sonst staut es sich.')}</div></div>`;
  }

  // ---------- Fabrik ----------
  const balList = () => { const it = Object.entries(A.bal).filter(([i]) => GD.items[i] && nm(i).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b[1].starve - a[1].starve || (a[1].pm - a[1].cm) - (b[1].pm - b[1].cm)); return it.slice(0, 60).map(([i, b]) => { const d = b.pm - b.cm; return `<div class="bal"><h3>${esc(nm(i))}</h3><b class="n ${d < -.5 ? 'w' : d > .5 ? 'g' : ''}">${d > 0 ? '+' : ''}${r1(d)}</b><small>${r1(b.pm)} hergestellt, ${r1(b.cm)} verbraucht</small><small>${b.starve ? `${mc(b.starve)} ${b.starve > 1 ? 'warten' : 'wartet'}` : ''}</small></div>`; }).join('') || '<p class="m" style="padding:16px 0">Dieses Teil kommt in deiner Fabrik nicht vor.</p>'; };
  const bar3 = s => `<div class="bar3" role="img" aria-label="${s.st[0]} laufen, ${s.st[2]} gedrosselt, ${s.n - s.st[0] - s.st[2]} stehen"><i style="flex:${s.st[0]}"></i><i style="flex:${s.st[2]}"></i><i style="flex:${s.n - s.st[0] - s.st[2]}"></i></div>`;
  function vFabrik() {
    const M = sum().machines, run = M.filter(m => m[10] === 0).length; if (!M.length) return '<section class="head"><p class="over">Fabrik</p><h1 tabindex="-1">Noch keine Maschinen</h1><p class="m">Sobald in deinem Spielstand Maschinen stehen, siehst du sie hier auf der Karte.</p></section>';
    const body = seg.fabrik === 'jam' ? (A.jam.length ? `<div class="list">${A.jam.slice(0, 12).map(j => `<button class="li" data-a="jam" data-v="${esc(j.k + ':' + j.item)}"><div><h3>${esc(jamHead(j))}</h3><small>${esc(jamText(j))}</small></div><span class="n m">${nf(j.n)}</span></button>`).join('')}</div>` : '<div class="card"><p>Keine Maschine wartet auf Material.</p></div>')
      : seg.fabrik === 'orte' ? `<div class="list">${A.sites.map(s => `<button class="li" data-a="site" data-v="${s.id}"><div><h3>${esc(siteName(s))}</h3><small>${mc(s.n)}${s.mw ? `, ${nf(s.mw)} MW` : ''}</small><div style="margin-top:8px">${bar3(s)}</div></div><span class="n m">${pct(s.st[0] / s.n)}</span></button>`).join('')}</div>`
      : `<input type="search" id="q" placeholder="Teil suchen" aria-label="Teil suchen" value="${esc(q)}"><div class="list" id="bal">${balList()}</div><small>Pro Minute, wenn alle Maschinen voll laufen.</small>`;
    return `<section class="head"><p class="over">Fabrik</p><h1 tabindex="-1" class="vh">Fabrik</h1><p class="big">${nf(run / M.length * 100)}<small>%</small></p><p>${nf(run)} von ${mc(M.length)} laufen voll.</p></section>
      <div class="two"><section class="sec"><div class="map"><canvas id="map" role="img" aria-label="Karte deiner Maschinen, die Standorte stehen auch als Liste darunter"></canvas></div><div class="key"><span><i></i>läuft</span><span><i class="hl"></i>gedrosselt</span><span><i class="st2"></i>steht oder wartet</span></div></section>
      <section class="sec"><div class="seg" role="group" aria-label="Ansicht">${[['jam', 'Engpässe'], ['orte', 'Standorte'], ['bilanz', 'Bilanz']].map(([k, l]) => `<button data-a="seg" data-v="fabrik:${k}" aria-pressed="${seg.fabrik === k}">${l}</button>`).join('')}</div>${body}</section></div>`;
  }
  let hit = [];
  function map() {
    const c = $('#map'); if (!c) return;
    const W = c.clientWidth, H = c.clientHeight, d = devicePixelRatio || 1; c.width = W * d; c.height = H * d;
    const x = c.getContext('2d'), M = sum().machines, lim = (a, f) => a.reduce((p, v) => f(p, v)); x.scale(d, d); hit = [];
    const near = A.sites.filter(s => s.n > 1).flatMap(s => s.ms), F = near.length > M.length * .8 ? near : M, xs = F.map(m => m[2]), ys = F.map(m => m[3]), x0 = lim(xs, Math.min), x1 = lim(xs, Math.max), y0 = lim(ys, Math.min), y1 = lim(ys, Math.max), k = Math.min((W - 90) / Math.max(200, x1 - x0), (H - 80) / Math.max(200, y1 - y0));
    const X = v => W / 2 + (v - (x0 + x1) / 2) * k, Y = v => H / 2 + 8 + (v - (y0 + y1) / 2) * k, edge = (v, m) => Math.max(10, Math.min(m - 10, v)), // Einzelne Ausreißer stehen am Rand
      st = [100, 250, 500, 1000, 2000].find(s => s * k > 55) || 2000;
    x.fillStyle = '#3e4642'; for (let a = Math.floor((x0 - W / k) / st) * st; X(a) < W; a += st) for (let b = Math.floor((y0 - H / k) / st) * st; Y(b) < H; b += st) x.fillRect(X(a) - 1, Y(b) - 1, 2, 2);
    const z = Math.max(4, Math.min(10, k * 9));
    for (const m of M) { const a = edge(X(m[2]), W), b = edge(Y(m[3]), H); if (m[10] === 0) { x.fillStyle = '#5fe39a'; x.fillRect(a - z / 2, b - z / 2, z, z); } else if (m[10] === 2) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(a - z / 2 + .75, b - z / 2 + .75, z - 1.5, z - 1.5); } else { x.fillStyle = '#e09a1a'; x.save(); x.translate(a, b); x.rotate(Math.PI / 4); x.fillRect(-z / 2, -z / 2, z, z); x.restore(); } }
    x.font = '500 14px Roboto,sans-serif'; const used = [[W - 150, H - 28, 150, 28]];
    for (const s of A.sites) { const t = siteName(s), w = x.measureText(t).width + 12, sx = X(s.x), bx = Math.max(6, Math.min(W - w - 6, sx - w / 2)), by = Math.max(6, Y(lim(s.ms.map(m => m[3]), Math.min)) - 30); hit.push([edge(sx, W), edge(Y(s.y), H), s.id]); if (s.n < 3 || used.some(([a, b, e, f]) => bx < a + e && bx + w > a && by < b + f && by + 22 > b)) continue; used.push([bx, by, w, 22]); x.fillStyle = '#0d0f0ee0'; x.fillRect(bx, by, w, 22); x.fillStyle = '#fff'; x.fillText(t, bx + 6, by + 16); }
    for (const p of sum().players) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(edge(X(p[0]), W), edge(Y(p[1]), H), 8, 0, 7); x.stroke(); }
    x.fillStyle = '#a9b2ad'; x.font = '13px Roboto,sans-serif'; x.textAlign = 'right'; x.fillText(`Punktabstand ${nf(st)} m`, W - 12, H - 12);
  }
  function siteSheet(id) {
    const s = A.sites.find(x => x.id === id); if (!s) return; const g = {};
    s.ms.forEach(m => { const k = m[1] + '|' + m[5]; (g[k] ||= { m, n: 0, st: [0, 0, 0, 0, 0, 0], w: new Set() }).n++; g[k].st[m[10]]++; if (m[11]) g[k].w.add(m[11]); });
    sheet(siteName(s), `<div class="sec">${bar3(s)}<small>${mc(s.n)}, ${pos(s)} vom Kartenmittelpunkt</small></div><label class="sec"><span class="m">Eigener Name</span><input type="text" id="sname" data-k="${s.id}" value="${esc(siteName(s))}"></label><div class="list">${Object.values(g).sort((a, b) => (b.n - b.st[0]) - (a.n - a.st[0])).map(({ m, n, st, w }) => `<div class="li">${ic(m[1])}<div><h3>${nf(n)} × ${esc(m[5] ? (m[0] === 'p' ? rn(m[5]) : nm(m[5])) : bn(m[1]))}</h3><small>${st.map((v, k) => v ? `${v} ${Core.ST[k]}` : '').filter(Boolean).join(', ')}${w.size ? `. Wartet auf ${[...w].map(i => esc(nm(i))).join(', ')}` : ''}</small></div></div>`).join('')}</div>`);
  }

  // ---------- Strom ----------
  function vStrom() {
    const n = A.net, s = sum(), res = n.cap - n.max, need = Math.max(0, Math.ceil(n.max * 1.15 - n.cap)), top = Math.max(n.cap, n.max, 1) * 1.04, T = S.tr, it = GD.items[T.item], fl = it?.l, mw = S.mw ?? (need || 300);
    const kinds = { wagon: ['Zug', 'Güterwagen', 'Güterwagen', 32], drone: ['Drohne', 'Drohne', 'Drohnen', 9], truck: ['Lkw', 'Lkw', 'Lkw', 48], tractor: ['Traktor', 'Traktor', 'Traktoren', 25] };
    let b;
    if (seg.strom === 'netz') { const nets = s.net.slice(1).filter(x => x.max > 10); b = n.max > 1 || n.cap ? `<div class="cols"><section class="card"><h3>Verbrauch bei Volllast</h3><div class="gauge"><em style="${n.cap / top > .4 ? `right:${100 - n.cap / top * 100}%` : `left:${n.cap / top * 100}%`}">Leistung ${nf(n.cap)} MW</em><div class="track"><i class="${res < 0 ? 'y' : ''}" style="width:${n.max / top * 100}%"></i></div><u style="left:${n.cap / top * 100}%"></u></div><small>${nf(n.max)} MW, wenn alles läuft. Beim Speichern waren es ${nf(n.now)} MW.</small></section>
        <section class="card"><h3>${res < 0 ? 'Bau Strom, bevor du erweiterst' : need ? 'Knapp, aber es reicht' : 'Genug Reserve'}</h3><p class="m">${need ? `Für 15 % Reserve fehlen ${nf(need)} MW.` : 'Du kannst weiterbauen.'}${n.off ? ` ${nf(n.off)} MW stehen still, weil Brennstoff fehlt.` : ''}${n.bio ? ` ${nf(n.bio)} MW kommen aus Biomasse und müssen von Hand gefüttert werden.` : ''}</p>${need ? '<button class="btn p" data-a="seg" data-v="strom:gen">Generatoren rechnen</button>' : ''}</section></div>${nets.length ? `<small>Dazu ${nets.length} kleinere, getrennte Netze.</small>` : ''}` : '<div class="card"><p>In diesem Spielstand gibt es noch kein Stromnetz.</p></div>'; }
    else if (seg.strom === 'gen') b = `<section class="card"><div class="row sp wrap"><h3>Zusätzliche Leistung in MW</h3>${stepper('mw', mw, 1, 50)}</div></section><div class="list">${[['GeneratorCoal', 75, 'Coal', .6, '3-1', 3], ['GeneratorFuel', 250, 'LiquidFuel', 0, '5-5', 5], ['GeneratorNuclear', 2500, 'NuclearFuelRod', .096, '8-1', 8]].map(([g, w, f, wa, id, t]) => { const c = Math.ceil(mw / w), l = c * w, ok = s.schem.includes(id); return `<div class="li"${ok ? '' : ' style="opacity:.6"'}>${ic(g)}<div><h3>${nf(c)} × ${esc(bn(g))}</h3><small>${r1(l * 60 / GD.items[f].e)}${unit(f)} ${esc(nm(f))}${wa ? ` und ${nf(l * wa)} m³ ${esc(nm('Water'))} pro Minute, ${Math.ceil(l * wa / 120)} × ${esc(bn('WaterPump'))}` : ' pro Minute'}</small>${ok ? '' : `<small>Noch nicht frei, kommt in Tier ${t}</small>`}</div></div>`; }).join('')}</div>`;
    else { const K = kinds[T.kind], cap = fl ? 1600 : K[3] * (it?.s || 1), ok = !(fl && T.kind !== 'wagon'), c = Math.ceil(T.rate * T.min / cap - 1e-9), lim = fl ? 600 : Core.BELT[A.belt];
      b = `<div class="cols"><section class="card"><button class="btn" style="justify-content:flex-start" data-a="pick" data-v="tr">${esc(nm(T.item))}</button><div class="seg" role="group" aria-label="Fahrzeug">${Object.entries(kinds).map(([k, v]) => `<button data-a="kind" data-v="${k}" aria-pressed="${T.kind === k}">${v[0]}</button>`).join('')}</div><div class="row sp wrap"><span>Pro Minute</span>${stepper('trrate', T.rate, 1, 10)}</div><div class="row sp wrap"><span>Rundfahrt in Minuten</span>${stepper('trmin', T.min, .5, 1)}</div></section>
        <section class="card">${ok ? `<h2>${nf(c)} ${K[c > 1 ? 2 : 1]}</h2><p class="m">Eine Ladung fasst ${nf(cap)}${unit(T.item)}. Jede Station braucht ${nf(Math.ceil(T.rate / lim))} × ${fl ? 'Rohr Mk.2' : `Band Mk.${A.belt}`}.</p>` : '<p>Flüssigkeiten fahren nur im Zug. Füll sie sonst vorher ab.</p>'}</section></div>`; }
    return `<section class="head"><p class="over">Strom</p><h1 tabindex="-1" class="vh">Strom und Transport</h1><p class="big"${res < 0 ? ' style="color:#f0b44a"' : ''}>${nf(res)}<small${res < 0 ? ' style="color:inherit"' : ''}>MW</small></p><p>${res < 0 ? 'fehlen, wenn alle Maschinen laufen.' : 'Reserve, wenn alle Maschinen laufen.'}</p></section>
      <section class="sec"><div class="seg" role="group" aria-label="Ansicht">${[['netz', 'Netz'], ['gen', 'Generatoren'], ['fahr', 'Transport']].map(([k, l]) => `<button data-a="seg" data-v="strom:${k}" aria-pressed="${seg.strom === k}">${l}</button>`).join('')}</div>${b}</section>`;
  }

  // ---------- Mehr ----------
  const PATH = '%LOCALAPPDATA%\\FactoryGame\\Saved\\SaveGames', when = d => new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
  const miners = () => sum().machines.filter(m => m[0] === 'e' && !m[14] && m[15]);
  const HOW = `<ol class="sec"><li class="row"><i class="d on"></i><span>Im Spiel speichern.</span></li><li class="row"><i class="d on"></i><span>Diesen Ordner öffnen und darin den Ordner mit der langen Nummer:<br><code>${PATH}</code></span></li><li class="row"><i class="d on"></i><span>Die neueste <code>.sav</code> auswählen.</span></li></ol><div class="row wrap"><button class="btn p" data-a="file">Datei auswählen</button><button class="btn" data-a="copy" data-v="${PATH}">Pfad kopieren</button></div>`;
  function vMehr() {
    const s = sum(), mi = miners(), set = mi.filter(m => S.pur[m[15]]).length;
    return `<section class="head"><p class="over">Mehr</p><h1 tabindex="-1">${S.sum ? esc(s.name) : 'Beispielwelt'}</h1><p class="m">${S.sum ? `${nf(s.sec / 3600)} Stunden gespielt, gespeichert ${when(s.date)}` : 'Erfundene Daten zum Ausprobieren'}</p></section>
      <div class="cols"><section class="sec"><h2>Spielstand</h2><div class="list"><button class="li" data-a="saveSheet"><div><h3>Neuen Spielstand laden</h3><small>Nach jeder Spielrunde, dann rücken die Schritte weiter</small></div></button>${S.sum ? '<button class="li" data-a="reset"><div><h3>Spielstand entfernen</h3><small>Deine Ziele und Namen bleiben</small></div></button>' : ''}</div>${s.mods ? `<small>Dieser Spielstand nutzt ${nf(s.mods)} Mods. Teile aus Mods zählen nicht mit.</small>` : ''}</section>
      <section class="sec"><h2>Genauer rechnen</h2><div class="list">${mi.length ? `<button class="li" data-a="purSheet"><div><h3>Reinheit der Vorkommen</h3><small>${set ? `${set} von ${mi.length} gesetzt` : `Bei ${mi.length} Minern rechne ich mit „normal“`}</small></div></button>` : ''}<button class="li" data-a="langSheet"><div><h3>Deutsche Namen</h3><small>${Object.keys(S.names).length ? 'Aktiv, aus deiner Sprachdatei' : 'Aus der Sprachdatei deiner Installation'}</small></div></button></div></section></div>
      <section class="sec"><h2>Über die App</h2><div class="card"><p>Version ${VERSION}. Gebaut von Luca und <span style="color:var(--claude)">Claude</span>.</p><p class="m">Dein Spielstand wird im Browser gelesen und nicht verändert.${cloud ? ' Auswertung und Ziele liegen in deinem Claude-Konto, damit du sie auf jedem Gerät siehst.' : ' Auswertung und Ziele bleiben auf diesem Gerät.'}</p><p class="m">Rezepte und Kosten: SatisfactoryTools, Spielversion 1.0. Inoffizielles Fanprojekt, nicht mit Coffee Stain Studios verbunden.</p></div></section>`;
  }
  const vHello = () => `<section class="hello"><p class="over">Satisfactory Begleiter</p><h1 tabindex="-1" class="big">Immer der nächste Schritt.</h1><p class="m" style="font-size:17px">Lade deinen Spielstand. Du wählst ein Ziel, und die App zeigt dir den Weg dorthin.</p>${HOW}<button class="btn x" style="justify-self:start;padding:0" data-a="demo">Erst mit Beispielwelt ansehen</button></section>`;

  // ---------- Sheets ----------
  const dlg = $('#sheet');
  function sheet(h, html) { dlg.innerHTML = `<div class="sht"><h2 id="sheet-h">${esc(h)}</h2><button class="btn x" data-a="close">Fertig</button></div><div class="shb">${html}</div>`; dlg.classList.remove('bye'); dlg.style.translate = ''; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  function close() { if (!dlg.open || dlg.classList.contains('bye')) return; dlg.classList.add('bye'); setTimeout(() => { dlg.close(); dlg.classList.remove('bye'); dlg.style.translate = ''; }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 160); }
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); }); dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  let ty = null; // Sheet folgt dem Finger, erst beim Loslassen wird animiert
  dlg.addEventListener('touchstart', e => { ty = dlg.scrollTop <= 0 && innerWidth < 960 ? e.touches[0].clientY : null; }, { passive: true });
  dlg.addEventListener('touchmove', e => { if (ty !== null) { const d = e.touches[0].clientY - ty; dlg.style.translate = `0 ${d > 0 && dlg.scrollTop <= 0 ? d : 0}px`; } }, { passive: true });
  dlg.addEventListener('touchend', e => { if (ty !== null) { const d = e.changedTouches[0].clientY - ty; if (d > 90 && dlg.scrollTop <= 0) close(); else dlg.style.translate = ''; ty = null; } });
  function goalSheet() {
    const T = [['aufzug', 'Aufzug'], ['meilenstein', 'Meilensteine'], ['automatisieren', 'Automatisieren'], ['forschung', 'MAM'], ['eigen', 'Eigenes']].filter(([k]) => k === 'eigen' || G.some(g => g.type === k)); if (!T.some(t => t[0] === seg.ziel)) seg.ziel = T[0][0];
    const L = G.filter(g => g.type === seg.ziel);
    sheet('Ziel wählen', `<div class="seg" role="group" aria-label="Art des Ziels" style="background:var(--bg)">${T.map(([k, l]) => `<button data-a="zseg" data-v="${k}" aria-pressed="${seg.ziel === k}">${l}</button>`).join('')}</div>${seg.ziel === 'eigen' ? `<p class="m">Du willst eine bestimmte Menge pro Minute? Wähl ein Teil.</p><button class="btn p" data-a="pick" data-v="own">Teil auswählen</button>` : `<div class="list">${L.map(g => `<button class="li" data-a="goal" data-v="${esc(g.id)}"><i class="d ${S.main?.id === g.id ? 'on' : ''}"></i><div><h3>${esc(title(g))}</h3><small>${esc(g.title.match(/^Tier \d/)?.[0] ? g.title.match(/^Tier \d/)[0] + ', ' + g.why : g.type === 'aufzug' ? 'Ö' + g.why.slice(1) : g.why)}</small></div>${g.parts ? `<span class="n m">${pct(g.p)}</span>` : ''}</button>`).join('')}</div>`}`);
  }
  let pickFor = '';
  function pickList(f = '') { const c = new Set(A.makes), t = f.trim().toLowerCase(); return Object.keys(GD.items).filter(i => (pickFor === 'tr' || !(i in Core.rawCost)) && (nm(i).toLowerCase().includes(t) || GD.items[i].n.toLowerCase().includes(t))).sort((a, b) => c.has(b) - c.has(a) || nm(a).localeCompare(nm(b), 'de')).slice(0, 80).map(i => `<button class="li" data-a="picked" data-v="${esc(i)}"><div><h3>${esc(nm(i))}</h3>${c.has(i) || i in Core.rawCost ? '' : '<small>Noch nicht freigeschaltet</small>'}</div></button>`).join('') || '<p class="m">Kein Teil gefunden.</p>'; }

  // ---------- Toast ----------
  let tt, undo; function toast(t, u) { const e = $('#toast'); undo = u; e.innerHTML = `<span>${esc(t)}</span>${u ? '<button data-a="undo">Rückgängig</button>' : ''}`; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, u ? 30000 : 3500); }

  // ---------- Ablauf ----------
  const V = { weg: ['Weg', vWeg], planer: ['Planer', vPlaner], fabrik: ['Fabrik', vFabrik], strom: ['Strom', vStrom], mehr: ['Mehr', vMehr] }, view = () => V[location.hash.slice(1)] ? location.hash.slice(1) : 'weg';
  $('#tabs').insertAdjacentHTML('beforeend', Object.entries(V).map(([k, [l]]) => `<a href="#${k}"><svg aria-hidden="true"><use href="#t-${k}"/></svg>${l}</a>`).join(''));
  function render() {
    const v = view(), m = $('#main'), neu = v !== lastView, f = document.activeElement?.id, s = sum(), show = has();
    document.body.classList.toggle('blank', !show); $('#side').hidden = !show; $('#chip').hidden = !show;
    m.innerHTML = show ? V[v][1]() : vHello(); m.classList.toggle('enter', neu); lastView = v;
    $('#chip').innerHTML = S.sum ? `<span><b>${esc(s.name)}</b>, ${when(s.date)}</span>` : '<span><b>Beispielwelt</b>, eigenen Spielstand laden</span>';
    document.querySelectorAll('#tabs a').forEach((a, i) => { const on = a.hash === '#' + v; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) { const p = $('.pill'); p.style.setProperty('--n', i); if (neu) { p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); } } });
    if (neu) scrollTo(0, 0); else if (f && f !== 'main') document.getElementById(f)?.focus({ preventScroll: true });
    map();
  }
  const go = v => { if (view() === v) { lastView = ''; render(); } else location.hash = v; };
  const setPlan = t => { const old = JSON.stringify(S.plan); S.plan.t = t; S.plan.built = {}; save(); go('planer'); if (JSON.parse(old).t.length && old !== JSON.stringify(S.plan)) toast('Neuer Plan berechnet.', () => { S.plan = JSON.parse(old); save(); render(); }); };
  const num = (id, v) => { v = Math.max(+$('#' + id)?.min || 0, Math.round(v * 1000) / 1000); if (id.startsWith('tr') && /^tr\d/.test(id)) S.plan.t[+id.slice(2)][1] = v; else if (id === 'mw') S.mw = v; else if (id === 'trrate') S.tr.rate = v; else if (id === 'trmin') S.tr.min = v; save(); render(); };

  const ACT = {
    close, goalSheet, saveSheet() { sheet('Spielstand laden', HOW + '<p class="m">Die Datei wird nur gelesen. Sehr große Spielstände lädst du besser am PC.</p>'); },
    file() { $('#file').click(); }, demo() { S.demo = true; save(); calc(); render(); },
    open(v) { const fi = R.find(x => !S.tick[x.id])?.id, was = open === v || (open === null && v === fi); open = was ? '' : v; render(); },
    tick(v, el) { if (el.checked) { S.tick[v] = 1; el.classList.add('puls'); open = null; toast('Schritt erledigt.', () => { delete S.tick[v]; save(); render(); }); setTimeout(render, 350); } else { delete S.tick[v]; render(); } save(); },
    hours(v) { S.hours = +v; save(); render(); },
    planStep(v) { const x = R.find(x => x.id === v); setPlan([[x.item, x.more ? S.main.rate : suggest(x)]]); },
    planItem(v) { const b = A.bal[v]; setPlan([[v, Math.max(1, nice(b ? b.cm - b.pm : 10))]]); },
    zseg(v) { seg.ziel = v; goalSheet(); },
    goal(v) { const old = S.main; S.main = keep(G.find(g => g.id === v)); open = null; save(); calc(); close(); go('weg'); if (old?.id !== v) toast('Neues Ziel gesetzt.', () => { S.main = old; save(); calc(); render(); }); },
    seg(v) { const [a, b] = v.split(':'); seg[a] = b; render(); },
    pick(v) { pickFor = v; sheet('Teil wählen', `<input type="search" id="pq" placeholder="Name eingeben" aria-label="Teil suchen"><div class="list" id="pl">${pickList()}</div>`); if (matchMedia('(hover:hover)').matches) $('#pq').focus(); },
    picked(i) { close(); if (pickFor === 'own') { S.main = { id: 'own:' + i, type: 'eigen', item: i, rate: 10, title: '' }; open = null; save(); calc(); go('weg'); sheetRate(); return; } if (pickFor === 'tr') S.tr.item = i; else if (pickFor === 'new') { S.plan.t.push([i, 10]); S.plan.built = {}; } else { S.plan.t[+pickFor][0] = i; S.plan.built = {}; } save(); render(); },
    lab(v, el) { const o = JSON.stringify(S.lab), on = el.checked; S.lab.set[v] = on; save(); calc(); redraw(); const m = GD.mam.find(m => m.id === v), still = !on && [...R.flatMap(x => x.list || []), ...(R.later || []).map(l => l.m)].some(x => x.id === v); toast(still ? `${sn(m)} bleibt drin, eine andere Forschung braucht es.` : `${sn(m)} ${on ? 'eingeplant' : 'entfernt'}.`, () => { S.lab = JSON.parse(o); save(); calc(); render(); }); },
    labMode(v) { S.lab = { mode: +v, set: {} }; save(); calc(); render(); },
    tdel(v) { const o = [...S.plan.t]; S.plan.t.splice(+v, 1); save(); render(); toast('Teil entfernt.', () => { S.plan.t = o; save(); render(); }); },
    mode(v) { S.plan.mode = v; save(); redraw(); }, clock(v) { S.plan.clock = +v; save(); redraw(); }, kind(v) { S.tr.kind = v; save(); render(); },
    built(v, el) { S.plan.built[v] = el.checked; if (el.checked) el.classList.add('puls'); el.closest('.bp').classList.toggle('tick', el.checked); save(); },
    jam(v) { const j = A.jam.find(j => j.k + ':' + j.item === v), wo = A.sites.filter(s => s.ms.some(m => m[11] === j.item || j.via.includes(m[11]))); sheet(jamHead(j), `<p>${esc(jamText(j))}</p>${j.via.some(i => i !== j.item) ? `<p class="m">Dadurch fehlen auch ${j.via.filter(i => i !== j.item).map(i => esc(nm(i))).join(', ')}.</p>` : ''}${wo.length ? `<div class="sec"><h3>Hier warten Maschinen</h3><div class="list">${wo.map(s => `<button class="li" data-a="site" data-v="${s.id}"><div><h3>${esc(siteName(s))}</h3><small>${pos(s)}</small></div></button>`).join('')}</div></div>` : ''}<button class="btn p" data-a="jamPlan" data-v="${esc(j.item)}">Plan für mehr ${esc(nm(j.item))}</button>`); },
    jamPlan(v) { close(); ACT.planItem(v); }, site: siteSheet,
    purSheet() { sheet('Reinheit der Vorkommen', `<p class="m">Im Spiel zeigt der Miner die Reinheit an. Sie steht nicht im Spielstand.</p><div class="sec">${miners().slice(0, 60).map(m => `<div class="sec" style="gap:8px"><div class="row">${ic(m[1])}<div><h3>${esc(nm(m[5]) || bn(m[1]))}</h3><small>${esc(bn(m[1]))}, ${pos({ x: m[2], y: m[3] })}</small></div></div><div class="seg" role="group" aria-label="Reinheit" style="background:var(--bg)">${[[1, 'Unrein'], [2, 'Normal'], [3, 'Rein']].map(([v, l]) => `<button data-a="pur" data-v="${esc(m[15])}:${v}" aria-pressed="${(S.pur[m[15]] || 0) === v}">${l}</button>`).join('')}</div></div>`).join('')}</div>`); },
    pur(v, el) { const [k, p] = [v.slice(0, v.lastIndexOf(':')), +v.slice(v.lastIndexOf(':') + 1)]; S.pur[k] = p; el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); save(); calc(); render(); },
    langSheet() { sheet('Deutsche Namen', `<p>Wähl diese Datei aus deiner Installation, dann heißen Teile und Maschinen wie im Spiel:</p><p><code>Satisfactory\\CommunityResources\\Docs\\de-DE.json</code></p><button class="btn p" data-a="langFile">Sprachdatei auswählen</button>${Object.keys(S.names).length ? '<button class="btn" data-a="en">Zurück zu englischen Namen</button>' : ''}<p id="langmsg" class="w"></p>`); },
    langFile() { $('#lang').click(); }, en() { S.names = {}; save(); close(); calc(); render(); },
    copy(v) { navigator.clipboard?.writeText(v).then(() => toast('Pfad kopiert.'), () => toast('Kopieren ist hier nicht möglich.')); },
    reset() { const o = S.sum, t = S.tick; S.sum = null; S.demo = false; S.tick = {}; save(); calc(); go('weg'); toast('Spielstand entfernt.', () => { S.sum = o; S.tick = t; save(); calc(); render(); }); },
    undo() { $('#toast').hidden = true; undo?.(); undo = null; },
    ownRate(v) { S.main.rate = Math.max(.1, +$('#ownr').value || 10); save(); calc(); close(); render(); }
  };
  const redraw = () => { const k = (d, i) => d.id || i, o = [...document.querySelectorAll('#main details')].map((d, i) => d.open && k(d, i)); render(); document.querySelectorAll('#main details').forEach((d, i) => { if (o.includes(k(d, i))) d.open = true; }); };
  const sheetRate = () => setTimeout(() => sheet('Wie viel pro Minute?', `<h3>${esc(nm(S.main.item))}</h3>${stepper('ownr', S.main.rate, .1, 5)}<button class="btn p" data-a="ownRate">Ziel setzen</button>`), 200);
  const bump = (b, d) => { const el = document.getElementById(b.dataset.v); if (el) el.value = Math.max(+el.min || 0, Math.round((+el.value + d * +b.dataset.st) * 1000) / 1000); };
  let hold; // gedrückt halten lässt den Wert immer schneller laufen
  document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-a=inc],[data-a=dec]'); if (!b) return; const d = b.dataset.a === 'inc' ? 1 : -1; let w = 400; const run = () => { bump(b, d); w = Math.max(40, w * .82); hold = setTimeout(run, w); }; bump(b, d); hold = setTimeout(run, 450); const end = () => { clearTimeout(hold); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (b.dataset.v !== 'ownr') num(b.dataset.v, +document.getElementById(b.dataset.v).value); }; addEventListener('pointerup', end); addEventListener('pointercancel', end); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'inc' || a === 'dec') { if (!e.detail) { bump(b, a === 'inc' ? 1 : -1); if (b.dataset.v !== 'ownr') num(b.dataset.v, +document.getElementById(b.dataset.v).value); } return; } ACT[a]?.(b.dataset.v, b); });
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.id === 'file') { if (el.files[0]) { close(); await load(el.files[0]); el.value = ''; } } else if (el.id === 'lang') { if (el.files[0]) await lang(el.files[0]); el.value = ''; }
    else if (el.id === 'palt') { S.plan.alt = el.checked; save(); redraw(); } else if (el.id === 'preuse') { S.plan.reuse = el.checked; save(); redraw(); }
    else if (el.id === 'sname') { const t = el.value.trim(); if (t) S.site[el.dataset.k] = t; else delete S.site[el.dataset.k]; save(); render(); }
    else if (el.type === 'number' && el.id !== 'ownr') num(el.id, +el.value);
  });
  document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; $('#bal').innerHTML = balList(); } else if (e.target.id === 'pq') $('#pl').innerHTML = pickList(e.target.value); });
  document.addEventListener('click', e => { if (e.target.id !== 'map') return; const b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, n = hit.map(h => [Math.hypot(h[0] - x, h[1] - y), h[2]]).sort((p, r) => p[0] - r[0])[0]; if (n && n[0] < 90) siteSheet(n[1]); });
  addEventListener('hashchange', render); addEventListener('resize', map); addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /\.sav$/i.test(f.name)); if (f) load(f); });

  // ---------- Dateien ----------
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src + ' fehlt')); document.head.append(s); });
  async function read(buf, name, prog) {
    try {
      return await new Promise((ok, no) => {
        const w = new Worker('js/worker.js'), end = (f, v) => { w.terminate(); f(v); };
        w.onmessage = ({ data: d }) => { if (d.p !== undefined) prog(d.p); if (d.sum) end(ok, d.sum); if (d.err) end(no, Object.assign(new Error(d.err), { parse: 1 })); };
        w.onerror = e => end(no, new Error(e.message || 'Worker blockiert'));
        w.postMessage({ buf, name, GD });
      });
    } catch (e) { // Worker blockiert: im Fenster lesen, die Seite steht dabei kurz
      if (e.parse) throw e;
      if (!window.SFP) await script('js/parser.js');
      if (!window.ExtractLoaded) { await script('js/extract.js'); window.ExtractLoaded = 1; }
      await new Promise(r => setTimeout(r, 50));
      return Extract.run(SFP.Parser.ParseSave(name, buf), GD);
    }
  }
  async function load(f) {
    const L = $('#load'), t = $('#load span'), b = $('#load b'); L.hidden = false; b.style.width = '0'; t.textContent = `${f.name} wird gelesen`;
    try {
      const s = await read(await f.arrayBuffer(), f.name.replace(/\.sav$/i, ''), p => { b.style.width = p * 100 + '%'; }), old = S.sum, before = old ? R.map(x => x.id) : [], goal = S.main;
      S.sum = s; S.tick = {}; open = null; const reached = old && goal && Core.isDone(GD, s, Core.analyze(GD, s, S.pur), goal); calc(); save(); L.hidden = true; lastView = ''; render();
      const now = new Set(R.map(x => x.id)), done = before.filter(x => !now.has(x)).length;
      toast(reached ? `Ziel erreicht: ${title(goal)}. Hier ist das nächste.` : done && S.main.id === goal?.id ? `${s.name} geladen, ${done} ${done > 1 ? 'Schritte' : 'Schritt'} weiter.` : `${s.name} geladen.`);
    } catch (err) { b.style.width = '0'; t.textContent = `${f.name} ließ sich nicht lesen. Speichere im Spiel neu und wähl die neue Datei. (${err.message.slice(0, 120)})`; }
  }
  async function lang(f) {
    try {
      const b = await f.arrayBuffer(), u = new Uint8Array(b), t = new TextDecoder(u[0] === 255 && u[1] === 254 ? 'utf-16le' : 'utf-8').decode(b), N = {}, sh = c => c.replace(/^(Desc_|Recipe_|Build_|BP_)/, '').replace(/_C$/, '');
      for (const g of JSON.parse(t.replace(/^\uFEFF/, ''))) for (const c of g.Classes || []) { const n = c.mDisplayName, k = sh(c.ClassName || ''); if (!n) continue; if (/^Recipe_/.test(c.ClassName)) { if (GD.recipes[k]) N['R:' + k] = n.replace(/^Alternativ\w*:\s*/, ''); } else if (/^Build_/.test(c.ClassName)) { if (GD.bld[k]) N['B:' + k] = n; } else if (/^(Research|Schematic)_/.test(c.ClassName)) { const id = k.replace(/^Schematic_/, ''); if (GD.ms.some(m => m.id === id) || GD.mam.some(m => m.id === id)) N['S:' + id] = n; } else if (GD.items[k]) N[k] = n; }
      if (!Object.keys(N).length) throw 0; S.names = N; save(); close(); calc(); render(); toast('Deutsche Namen sind aktiv.');
    } catch { const m = $('#langmsg'); if (m) m.textContent = 'Das ist keine passende Sprachdatei. Sie heißt de-DE.json.'; }
  }

  calc(); render(); document.fonts?.ready.then(map); sync();
  if ($('#file').files[0]) load($('#file').files[0]);
  if (location.hostname.endsWith('.github.io') || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {}); // offline nutzbar
})();
