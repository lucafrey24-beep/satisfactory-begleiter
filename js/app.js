(async () => {
  const $ = s => document.querySelector(s), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (x, d = 0) => (+x || 0).toLocaleString('de-DE', { maximumFractionDigits: d }), r1 = x => nf(x, Math.abs(x) < 10 ? 2 : 1);
  const GD = await (await fetch('js/data.json')).json(), KEY = 'satisfactory-begleiter';
  const fresh = () => ({ v: 1, at: 0, sum: null, goals: [], plan: { t: [], alt: true, reuse: true, mode: 'mix', clock: 1, built: {} }, names: {}, pur: {}, site: {}, hours: 5, tr: { item: 'IronPlate', rate: 240, min: 6, kind: 'wagon' } });
  let S = fresh(), A, G, tip = 0, filter = 'alle', q = '', open = '', undo = null, cloud = null;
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
      const doc = db.doc(`data/users/${id}/state`), snap = await doc.get(); cloud = doc; $('footer').append(' Auswertung und Ziele werden in deinem Claude-Konto gespeichert, damit du sie auf jedem Gerät siehst.');
      if (snap.exists && snap.data().at > S.at) { S = { ...fresh(), ...JSON.parse(await unzip(snap.data().z)) }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} calc(); render(); } else if (S.at && !(snap.exists && snap.data().at === S.at)) push();
    } catch {}
  }

  // ---------- Namen ----------
  const nm = i => S.names[i] || GD.items[i]?.n || i, rn = r => S.names['R:' + r] || GD.recipes[r]?.n || r, bn = b => S.names['B:' + b] || GD.bld[b]?.n || b;
  const byName = t => { t = t.trim().toLowerCase(); return Object.keys(GD.items).find(i => nm(i).toLowerCase() === t) || Object.keys(GD.items).find(i => GD.items[i].n.toLowerCase() === t); };
  const unit = i => GD.items[i]?.l ? ' m³' : '';
  const title = g => g.type === 'automatisieren' ? nm(g.item) + ' automatisieren' : g.type === 'engpass' ? { none: 'Fehlt ganz: ', way: 'Kommt nicht an: ', few: 'Zu wenig: ' }[g.jam?.k || g.id.split(':')[1]] + nm(g.item) : g.type === 'eigen' ? `${nm(g.item)}: ${nf(g.rate, 1)}${unit(g.item)} pro Minute` : g.title;
  const jamText = j => ({ none: `Keine laufende Maschine stellt ${nm(j.item)} her.`, way: `${nm(j.item)} wird hergestellt, kommt aber nicht überall an. Prüf Bänder, Splitter und volle Ausgänge.`, few: j.gap > .05 ? `Unter Volllast fehlen ${r1(j.gap)}${unit(j.item)} pro Minute.` : `Es wird nur so viel ${nm(j.item)} hergestellt, wie verbraucht wird. Jeder Aussetzer fehlt sofort.` })[j.k] + (j.k === 'way' && A.bal[j.item].cm - A.bal[j.item].pm > 1 ? ` Unter Volllast fehlen zusätzlich ${r1(A.bal[j.item].cm - A.bal[j.item].pm)}${unit(j.item)} pro Minute.` : '') + ` ${mc(j.n)} ${j.n > 1 ? 'warten' : 'wartet'}.`;
  const mc = n => nf(n) + (n === 1 ? ' Maschine' : ' Maschinen');
  const siteName = s => { const k = Object.keys(S.site).find(k => { const [x, y] = k.split('_').map(Number); return Math.hypot(x - s.x, y - s.y) < 120; }); return k ? S.site[k] : s.gen ? 'Kraftwerk' : s.outs[0] ? nm(s.outs[0]) + '-Werk' : 'Außenposten'; };
  const unlockedBy = i => GD.ms.find(m => m.r.some(r => GD.recipes[r].o[i] && !GD.recipes[r].a)) || GD.mam.find(m => m.r.some(r => GD.recipes[r].o[i]));

  const sum = () => S.sum || demoData, demoData = demoSave();
  function calc() { A = Core.analyze(GD, sum(), S.pur); G = Core.goals(GD, sum(), A); $('#itemlist').innerHTML = Object.keys(GD.items).map(nm).sort((a, b) => a.localeCompare(b, 'de')).map(n => `<option value="${esc(n)}">`).join(''); }
  const live = g => G.find(x => x.id === g.id) || g;

  // ---------- Kopf ----------
  function head() {
    const s = sum(), h = Math.floor(s.sec / 3600);
    $('#saveinfo').textContent = s.demo ? 'Beispieldaten, noch kein eigener Spielstand' : `${s.name}, ${nf(h)} Std. gespielt, Stand ${new Date(s.date).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}`;
    const ad = Core.advice(GD, s, A, G), a = ad[tip % Math.max(1, ad.length)];
    if (!a) { $('#say').innerHTML = '<h1>Alles läuft.</h1><p>Such dir unter Ziele etwas Neues aus.</p>'; return; }
    const g = a.g && G.find(x => x.id === a.g), h1 = a.jam ? title({ type: 'engpass', id: '', item: a.jam.item, jam: a.jam }) : a.auto ? nm(a.auto) + ' automatisieren' : a.h;
    const t = a.jam ? jamText(a.jam) : a.auto ? a.t[0].toUpperCase() + a.t.slice(1) + '.' : a.t;
    $('#say').innerHTML = `<h1>${esc(h1)}</h1><p>${esc(t)}</p><div class="row">${g ? `<button data-a="goal" data-v="${esc(g.id)}" class="${S.goals.some(x => x.id === g.id) ? 'on' : ''}">${S.goals.some(x => x.id === g.id) ? 'Ist dein Ziel' : 'Als Ziel wählen'}</button>` : ''}${ad.length > 1 ? `<button data-a="tip">Nächster Tipp (${tip % ad.length + 1}/${ad.length})</button>` : ''}</div>`;
  }

  // ---------- Karte ----------
  let hit = [];
  function map() {
    const c = $('#map'), W = c.clientWidth, H = c.clientHeight, d = devicePixelRatio || 1; c.width = W * d; c.height = H * d;
    const x = c.getContext('2d'); x.scale(d, d); hit = [];
    const M = sum().machines, P = sum().players;
    if (!M.length) { x.fillStyle = '#fff'; x.font = '16px Barlow,sans-serif'; x.fillText('Noch keine Maschinen gebaut.', 16, 32); return; }
    const xs = M.map(m => m[2]), ys = M.map(m => m[3]), min = a => a.reduce((p, v) => Math.min(p, v)), max = a => a.reduce((p, v) => Math.max(p, v));
    const x0 = min(xs), x1 = max(xs), y0 = min(ys), y1 = max(ys), k = Math.min((W - 70) / Math.max(200, x1 - x0), (H - 90) / Math.max(200, y1 - y0));
    const X = v => W / 2 + (v - (x0 + x1) / 2) * k, Y = v => H / 2 + (v - (y0 + y1) / 2) * k;
    const st = [100, 250, 500, 1000, 2000].find(s => s * k > 55) || 2000; x.strokeStyle = '#1c221b'; x.beginPath();
    for (let v = Math.floor((x0 - W / k) / st) * st; X(v) < W; v += st) { x.moveTo(X(v), 0); x.lineTo(X(v), H); } for (let v = Math.floor((y0 - H / k) / st) * st; Y(v) < H; v += st) { x.moveTo(0, Y(v)); x.lineTo(W, Y(v)); } x.stroke();
    const z = Math.max(3, Math.min(9, k * 9));
    for (const m of M) { x.fillStyle = m[10] === 0 ? '#9be22d' : m[10] === 2 ? '#fff' : '#ff7a4d'; x.fillRect(X(m[2]) - z / 2, Y(m[3]) - z / 2, z - .5, z - .5); }
    x.font = '600 14px Barlow,sans-serif'; const used = [[0, H - 34, 340, 34]];
    for (const s of A.sites) {
      const t = siteName(s), w = x.measureText(t).width + 12, sx = X(s.x), top = Y(min(s.ms.map(m => m[3]))) - 26, bx = Math.max(4, Math.min(W - w - 4, sx - w / 2)), by = Math.max(4, top);
      hit.push([sx, Y(s.y), s.id]); if (s.n < 3 || used.some(([a, b, e, f]) => bx < a + e && bx + w > a && by < b + f && by + 22 > b)) continue;
      used.push([bx, by, w, 22]); x.fillStyle = '#0b0d0bdd'; x.fillRect(bx, by, w, 22); x.fillStyle = '#fff'; x.fillText(t, bx + 6, by + 16);
    }
    for (const p of P) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(p[0]), Y(p[1]), 7, 0, 7); x.stroke(); }
    x.fillStyle = '#b9c3b5'; x.font = '13px Barlow,sans-serif'; x.textAlign = 'right'; x.fillText(`1 Kästchen = ${nf(st)} m${W > 460 ? ', Norden oben' : ''}`, W - 12, W > 620 ? H - 14 : 18);
  }

  // ---------- Ziele ----------
  function partRows(ps) {
    return ps.map(p => { const lock = !A.makes.has(p.item) && !(p.item in Core.rawCost) && p.left && unlockedBy(p.item), min = p.rate > .01 ? p.left / p.rate : 0;
      return `<div class="part"><span>${esc(nm(p.item))}</span><span class="num">${nf(p.need - p.left)} / ${nf(p.need)}</span>${p.left ? `<small>${lock ? 'Rezept fehlt noch: ' + esc(lock.t ? `Tier ${lock.t} ${lock.n}` : 'MAM ' + lock.n) : p.rate > .01 ? `Überschuss ${r1(p.rate)}/min, fertig in ${min > 90 ? nf(min / 60, 1) + ' Std.' : nf(Math.ceil(min)) + ' Min.'}` : p.made ? 'wird hergestellt, aber komplett weiterverbraucht' : 'keine laufende Produktion'}</small>` : ''}</div>`; }).join('');
  }
  function goalCard(g0) {
    const g = live(g0), done = Core.isDone(GD, sum(), A, g0), cur = A.bal[g.item]?.pm || 0, jam = g.jam && !done;
    const p = done ? 1 : g.type === 'automatisieren' || g.type === 'eigen' ? Math.min(1, cur / (g0.rate || 5)) : g.p || 0;
    return `<article class="card act"><div class="row sp"><h3>${esc(title(g))}</h3>${done ? '<span class="tag">erledigt</span>' : ''}</div><div class="meter"><b style="width:${p * 100}%"></b></div>
      ${g.parts ? `<div>${partRows(g.parts)}</div>` : `<p>${jam ? esc(jamText(g.jam)) : g.type === 'strom' ? `${nf(A.net.cap)} MW Leistung, ${nf(A.net.max)} MW unter Volllast.` : g.item && !done ? `Aktuell ${r1(cur)}${unit(g.item)} pro Minute.` : ''}</p>`}
      <div class="row foot">${done ? '' : g.type === 'strom' ? '<a class="btn light" href="#strom">Generatoren rechnen</a>' : g.type === 'forschung' ? '' : `<button class="on" data-a="plan" data-v="${esc(g.id)}">Produktion planen</button>`}<button data-a="drop" data-v="${esc(g.id)}">${done ? 'Abhaken' : 'Entfernen'}</button></div></article>`;
  }
  const TYPES = { alle: 'Alle', aufzug: 'Weltraumaufzug', meilenstein: 'Meilensteine', engpass: 'Engpässe', strom: 'Strom', automatisieren: 'Automatisieren', forschung: 'MAM' };
  function vZiele() {
    const rest = G.filter(g => !S.goals.some(x => x.id === g.id) && (filter === 'alle' || g.type === filter)), cap = open === 'all' ? 999 : 12;
    const need = S.goals.some(g => live(g).parts?.some(p => p.left));
    return `${sum().demo ? `<div class="demo row sp"><div><b>Das sind Beispieldaten.</b><br><small>Lade deinen Spielstand, dann passen sich Ziele, Karte und Planer an.</small></div><label class="btn" style="color:#0b0d0b" for="file">Spielstand laden</label></div>` : ''}
    <section class="s"><div class="row sp"><h2>Deine Ziele</h2>${undo ? '<button data-a="undo">Rückgängig</button>' : ''}${need ? `<label class="row mute">Mengen fertig in <select id="hours" style="width:auto">${[1, 2, 5, 10, 20].map(h => `<option value="${h}"${h === S.hours ? ' selected' : ''}>${h} Std.</option>`).join('')}</select></label>` : ''}</div>
      ${S.goals.length ? `<div class="cards">${S.goals.map(goalCard).join('')}</div>` : '<p class="mute">Noch keins gewählt. Die Vorschläge unten kommen aus dem Spielstand.</p>'}</section>
    <section class="s"><h2>Eigenes Ziel</h2><div class="form"><label class="f">Teil<input id="ownitem" list="itemlist" placeholder="z. B. ${esc(nm('Motor'))}"></label><label class="f">Menge pro Minute<input id="ownrate" type="number" min="0.1" step="any" value="10"></label><button class="go" data-a="own">Hinzufügen</button><p id="ownmsg" class="bad" hidden>Dieses Teil kenne ich nicht. Wähl eins aus der Liste.</p></div></section>
    <section class="s"><h2>Vorschläge aus dem Spielstand</h2><div class="row">${Object.entries(TYPES).filter(([k]) => k === 'alle' || G.some(g => g.type === k)).map(([k, v]) => `<button data-a="filter" data-v="${k}" class="${filter === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="list">${rest.slice(0, cap).map(g => `<div class="li goal"><div><b>${esc(title(g))}</b><br><small>${esc(g.jam ? jamText(g.jam) : g.why)}</small></div>${g.parts || g.type === 'strom' ? `<div class="meter" title="${nf(g.p * 100)} %"><b style="width:${g.p * 100}%"></b></div>` : '<span></span>'}<button data-a="goal" data-v="${esc(g.id)}">Wählen</button></div>`).join('') || '<p class="mute">Hier ist gerade nichts offen.</p>'}</div>
      ${rest.length > cap ? `<div><button data-a="all">${rest.length - cap} weitere zeigen</button></div>` : ''}</section>`;
  }

  // ---------- Planer ----------
  function runPlan() {
    const P = S.plan, t = {}; for (const [i, r] of P.t) if (r > 0) t[i] = (t[i] || 0) + r;
    if (!Object.keys(t).length) return null;
    const rs = {}; A.rec.forEach(r => { if (P.alt || !GD.recipes[r].a) rs[r] = GD.recipes[r]; });
    const sup = {}; if (P.reuse) for (const i in A.bal) { const v = Math.min(A.bal[i].pm - A.bal[i].cm, A.bal[i].pi - A.bal[i].ci); if (v > .1 && !t[i]) sup[i] = v; }
    return Planner.plan({ recipes: rs, targets: t, supply: sup, rawCost: Core.rawCost, machineCost: { roh: .05, mix: 1, klein: 20 }[P.mode] });
  }
  function vPlaner() {
    const P = S.plan, R = runPlan(); let mw = 0, cnt = 0, body = '';
    if (R) {
      const io = o => Object.entries(o).map(([i, v]) => `${r1(v)}${unit(i)} ${esc(nm(i))}`).join(', '), belt = Core.BELT[A.belt];
      R.steps = Planner.order(R.steps);
      const rows = R.steps.map(s => { const m = Planner.machines(s.n, P.clock), pw = Planner.power(s.mw, m.count, m.clock); mw += pw; cnt += m.count;
        const big = Object.entries({ ...s.in, ...s.out }).filter(([i, v]) => !GD.items[i]?.l && v > belt).map(([i, v]) => `${esc(nm(i))} braucht ${Math.ceil(v / belt)} Bänder Mk.${A.belt}`), on = P.built[s.id];
        return `<label class="li step${on ? ' done' : ''}"><input type="checkbox" data-a="built" data-v="${esc(s.id)}"${on ? ' checked' : ''} aria-label="gebaut"><span><b>${m.count} × ${esc(bn(s.m))}</b><br><small>je ${nf(Math.max(1, m.clock * 100), 1)} % Takt</small></span><span class="io">${esc(rn(s.id))}${GD.recipes[s.id].a ? ' <span class="tag">Alternativ</span>' : ''}<br><small>${io(s.in)} → ${io(s.out)}</small>${big.length ? `<br><small class="hot">${big.join('; ')}</small>` : ''}</span><span class="num">${nf(pw, 1)} MW</span></label>`; }).join('');
      const free = A.net.cap - A.net.max, chips = (o, cl = '') => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<div class="part"><span>${esc(nm(i))}</span><span class="num ${cl}">${r1(v)}${unit(i)}/min</span></div>`).join('');
      const miss = Object.keys(R.missing);
      body = `${miss.length ? `<section class="s card"><h3 class="bad">Noch nicht herstellbar</h3>${miss.map(i => { const u = unlockedBy(i); return `<div class="part"><span>${esc(nm(i))}, ${r1(R.missing[i])}/min</span><span></span><small>${u ? 'Rezept kommt mit ' + esc(u.t ? `Tier ${u.t}: ${u.n}` : u.t === 0 ? u.n : 'MAM: ' + u.n) : 'kein freies Rezept'}</small></div>`; }).join('')}</section>` : ''}
      <div class="stats"><div><span class="big">${nf(cnt)}</span>Maschinen</div><div><span class="big">${nf(mw)} MW</span>zusätzlicher Strom</div><div><span class="big ${free < mw ? 'bad' : 'hot'}">${nf(free)} MW</span>Reserve bei Volllast</div></div>
      <section class="s"><h2>Bauplan</h2><p class="mute">Von oben nach unten bauen: erst die Rohstoffe, zuletzt das Zielteil. Hak ab, was steht.</p><div class="list">${rows || '<p class="mute">Nichts zu bauen, dein Überschuss reicht.</p>'}</div></section>
      <div class="cards">${Object.keys(R.raw).length ? `<section class="card"><h3>Rohstoffe</h3><div>${chips(R.raw)}</div></section>` : ''}${Object.keys(R.reuse).length ? `<section class="card"><h3>Aus deinem Überschuss</h3><div>${chips(R.reuse)}</div></section>` : ''}${Object.keys(R.extra).length ? `<section class="card"><h3>Bleibt übrig</h3><p class="mute">Weiterverarbeiten oder versenken, sonst staut es sich.</p><div>${chips(R.extra)}</div></section>` : ''}</div>`;
    }
    return `<section class="s"><div class="row sp"><h2>Was soll herauskommen?</h2>${P.t.length ? '<button data-a="clear">Leeren</button>' : ''}</div>
      ${P.t.map(([i, r], k) => `<div class="tg"><input id="ti${k}" list="itemlist" data-c="ti" data-k="${k}" value="${esc(nm(i))}" aria-label="Teil"><input id="tr${k}" type="number" min="0" step="any" data-c="tr" data-k="${k}" value="${+(+r).toFixed(3)}" aria-label="Menge pro Minute"><button data-a="tdel" data-v="${k}" aria-label="Entfernen">✕</button></div>`).join('')}
      <div class="tg"><input id="tnew" list="itemlist" data-c="tnew" placeholder="Teil hinzufügen" aria-label="Teil hinzufügen"><span class="mute" style="align-self:center">pro Minute</span><span></span></div>
      <div class="form"><label class="f">Vorgehen<select id="pmode" data-c="mode">${[['mix', 'Ausgewogen'], ['roh', 'Rohstoffe sparen'], ['klein', 'Wenige Maschinen']].map(([k, v]) => `<option value="${k}"${P.mode === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label class="f">Höchster Takt<select id="pclock" data-c="clock">${[1, 1.5, 2, 2.5].map(c => `<option value="${c}"${P.clock === c ? ' selected' : ''}>${c * 100} %</option>`).join('')}</select></label>
      <label class="row"><input type="checkbox" id="palt" data-c="alt"${P.alt ? ' checked' : ''}>Alternativrezepte nutzen</label><label class="row"><input type="checkbox" id="preuse" data-c="reuse"${P.reuse ? ' checked' : ''}>Überschuss einrechnen</label></div></section>${body || '<p class="mute">Wähl ein Teil oder starte aus einem Ziel mit „Produktion planen“. Gerechnet wird nur mit Rezepten, die du freigeschaltet hast.</p>'}`;
  }

  // ---------- Fabrik ----------
  function vFabrik() {
    const cur = A.sites.find(s => s.id === open), items = Object.entries(A.bal).filter(([i]) => GD.items[i] && nm(i).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b[1].starve - a[1].starve || (a[1].pm - a[1].cm) - (b[1].pm - b[1].cm));
    const pos = s => `${nf(Math.abs(s.x))} m ${s.x < 0 ? 'West' : 'Ost'}, ${nf(Math.abs(s.y))} m ${s.y < 0 ? 'Nord' : 'Süd'}`;
    const detail = s => { const g = {}; s.ms.forEach(m => { const k = m[1] + '|' + m[5]; (g[k] ||= { m, n: 0, st: [0, 0, 0, 0, 0, 0], w: {} }).n++; g[k].st[m[10]]++; if (m[11]) g[k].w[m[11]] = (g[k].w[m[11]] || 0) + 1; });
      return `<section class="s card"><div class="row sp"><h2>${esc(siteName(s))}</h2><button data-a="site" data-v="">Schließen</button></div><p class="mute">${pos(s)} vom Kartenmittelpunkt</p><div class="form"><label class="f">Eigener Name<input id="sname" data-c="sname" data-k="${s.id}" value="${esc(siteName(s))}"></label></div>
        <div class="list">${Object.values(g).sort((a, b) => (b.n - b.st[0]) - (a.n - a.st[0])).map(({ m, n, st, w }) => `<div class="li"><div class="row sp"><b>${n} × ${esc(bn(m[1]))}${m[5] ? ': ' + esc(m[0] === 'p' ? rn(m[5]) : nm(m[5])) : ''}</b><span class="${st[0] === n ? 'hot' : ''}">${st.map((v, k) => v ? `${v} ${Core.ST[k]}` : '').filter(Boolean).join(', ')}</span></div>${Object.keys(w).length ? `<small>Wartet auf ${Object.keys(w).map(i => esc(nm(i))).join(', ')}</small>` : ''}</div>`).join('')}</div></section>`; };
    if (!A.sites.length) return '<p>In diesem Spielstand stehen noch keine Maschinen.</p>';
    return `${cur ? detail(cur) : ''}${A.jam.length ? `<section class="s"><h2>Wo es hängt</h2><div class="cards">${A.jam.slice(0, 6).map(j => `<article class="card"><h3>${esc(title({ type: 'engpass', id: '', item: j.item, jam: j }))}</h3><p>${esc(jamText(j))}</p>${j.via.length > 1 || j.via[0] !== j.item ? `<small>Betrifft auch ${j.via.filter(i => i !== j.item).slice(0, 4).map(i => esc(nm(i))).join(', ')}</small>` : ''}<div class="foot"><button data-a="goal" data-v="fix:${j.k}:${esc(j.item)}">Als Ziel wählen</button></div></article>`).join('')}</div></section>` : ''}
    <section class="s"><h2>Standorte</h2><div class="cards">${A.sites.filter(s => s.n > 2).slice(0, 24).map(s => `<article class="card"><h3>${esc(siteName(s))}</h3><div class="meter"><b style="width:${s.st[0] / s.n * 100}%"></b></div><p>${s.st[0]} von ${s.n} Maschinen laufen voll${s.mw ? `, ${nf(s.mw)} MW` : ''}</p><small>${s.outs.slice(0, 4).map(i => esc(nm(i))).join(', ') || 'Strom'}</small><div class="foot"><button data-a="site" data-v="${s.id}">Ansehen</button></div></article>`).join('')}</div></section>
    <section class="s"><h2>Bilanz pro Minute</h2><label class="f" style="max-width:360px">Teil suchen<input id="q" value="${esc(q)}"></label><div class="list" id="bal">${balRows(items)}</div></section>`;
  }
  const balRows = items => `<div class="li bal head"><span>Teil</span><span class="num">Hergestellt</span><span class="num">Verbraucht</span><span class="num">Differenz</span><span>Hinweis</span></div>` + items.slice(0, 60).map(([i, b]) => { const d = b.pm - b.cm; return `<div class="li bal"><b>${esc(nm(i))}</b><span class="num" data-l="Hergestellt">${r1(b.pm)}</span><span class="num" data-l="Verbraucht">${r1(b.cm)}</span><span class="num ${d < -.5 ? 'bad' : ''}" data-l="Differenz">${d > 0 ? '+' : ''}${r1(d)}</span><small>${b.starve ? `${mc(b.starve)} ${b.starve > 1 ? 'warten' : 'wartet'} darauf` : !b.users ? 'geht ins Lager' : ''}</small></div>`; }).join('') + `<p class="mute">Bei Volllast aller laufenden Maschinen.${items.length > 60 ? ` ${items.length - 60} weitere über die Suche.` : ''}</p>`;

  // ---------- Strom und Transport ----------
  function vStrom() {
    const n = A.net, s = sum(), need = Math.max(0, Math.ceil(n.max * 1.15 - n.cap)), top = Math.max(n.cap, n.max, 1), has = id => s.schem.includes(id);
    const mw = S.mw ?? (need || 300), T = S.tr, it = GD.items[T.item], fluid = it?.l;
    const gens = [['GeneratorCoal', 75, 'Coal', .6, '3-1'], ['GeneratorFuel', 250, 'LiquidFuel', 0, '5-5'], ['GeneratorNuclear', 2500, 'NuclearFuelRod', .096, '8-1']].map(([g, w, f, wa, id]) => { const c = Math.ceil(mw / w), load = c * w; return `<article class="card"><h3>${c} × ${esc(bn(g))}</h3><p>${r1(load * 60 / GD.items[f].e)}${unit(f)} ${esc(nm(f))}/min${wa ? `<br>${nf(load * wa)} m³ ${esc(nm('Water'))}/min, also ${Math.ceil(load * wa / 120)} × ${esc(bn('WaterPump'))}` : ''}</p>${has(id) ? '' : `<small>Noch nicht frei: Tier ${id[0] === '5' ? 5 : id[0]}</small>`}</article>`; }).join('');
    const cap = { wagon: fluid ? 1600 : 32 * (it?.s || 0), drone: 9 * (it?.s || 0), truck: 48 * (it?.s || 0), tractor: 25 * (it?.s || 0) }[T.kind], ok = it && !(fluid && T.kind !== 'wagon'), cnt = ok ? Math.ceil(T.rate * T.min / cap - 1e-9) : 0, lim = fluid ? 600 : Core.BELT[A.belt];
    const kinds = { wagon: ['Güterwagen', 'Güterwagen'], drone: ['Drohne', 'Drohnen'], truck: ['Lkw', 'Lkw'], tractor: ['Traktor', 'Traktoren'] }, belts = [1, 2, 3, 4, 5, 6].map(k => [k, s.counts['ConveyorBeltMk' + k] || 0]), bm = Math.max(1, ...belts.map(b => b[1])), V = s.vehicles;
    return `<section class="s"><h2>Stromnetz</h2>${n.max > 1 || n.cap ? `<div class="stats"><div><span class="big">${nf(n.cap)} MW</span>Leistung</div><div><span class="big">${nf(n.now)} MW</span>Verbrauch beim Speichern</div><div><span class="big ${n.max > n.cap ? 'bad' : ''}">${nf(n.max)} MW</span>Verbrauch bei Volllast</div></div>
      <div class="card">${[['Leistung', n.cap], ['Beim Speichern', n.now], ['Volllast', n.max]].map(([l, v]) => `<div><small>${l}</small><div class="meter"><b class="${v > n.cap ? 'bad' : ''}" style="width:${v / top * 100}%"></b></div></div>`).join('')}<p>${n.off ? `Generatoren ohne Brennstoff: ${nf(n.off)} MW liegen brach. ` : ''}${n.bat ? `In Speichern: ${nf(n.bat)} MWh. ` : ''}${n.cap >= n.max * 1.15 ? 'Genug Reserve.' : `Für 15 % Reserve fehlen ${nf(need)} MW.`}</p></div>${s.net.length > 1 ? `<small>Größtes von ${s.net.length} getrennten Netzen.</small>` : ''}` : '<p class="mute">Kein Stromnetz in diesem Spielstand.</p>'}</section>
    <section class="s"><h2>Generatoren rechnen</h2><div class="form"><label class="f">Zusätzliche Leistung in MW<input id="mw" type="number" min="1" data-c="mw" value="${mw}"></label></div><div class="cards">${gens}</div></section>
    <section class="s"><h2>Transport rechnen</h2><div class="form"><label class="f">Teil<input id="tritem" list="itemlist" data-c="tritem" value="${esc(nm(T.item))}"></label><label class="f">Menge pro Minute<input id="trrate" type="number" min="1" data-c="trrate" value="${T.rate}"></label><label class="f">Fahrzeug<select id="trkind" data-c="trkind">${Object.entries(kinds).map(([k, v]) => `<option value="${k}"${k === T.kind ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label><label class="f">Rundfahrt in Minuten<input id="trmin" type="number" min="0.5" step="any" data-c="trmin" value="${T.min}"></label></div>
      <div class="card">${ok ? `<span class="big">${cnt} ${kinds[T.kind][cnt > 1 ? 1 : 0]}</span><p>Eine Ladung fasst ${nf(cap)}${unit(T.item)} ${esc(nm(T.item))}. Jede Station braucht dafür ${Math.ceil(T.rate / lim)} ${fluid ? 'Rohr Mk.2' : `Band Mk.${A.belt}`} oder mehr.</p>` : '<p>Flüssigkeiten rechne ich nur für Güterwagen. Füll sie sonst vorher ab.</p>'}</div></section>
    <section class="s"><h2>Deine Bänder</h2><div class="card">${belts.map(([k, v]) => `<div><div class="row sp"><small>Mk.${k}, ${nf(Core.BELT[k])}/min${k > A.belt ? ', noch nicht frei' : ''}</small><span class="num">${nf(v)}</span></div><div class="meter"><b style="width:${v / bm * 100}%"></b></div></div>`).join('')}</div>${Object.keys(V).length ? `<p class="mute">Unterwegs: ${[['Locomotive', 'Lokomotiven'], ['FreightWagon', 'Güterwagen'], ['DroneTransport', 'Drohnen'], ['Truck', 'Lkw'], ['FluidTruck', 'Tank-Lkw'], ['Tractor', 'Traktoren']].filter(([k]) => V[k]).map(([k, l]) => `${V[k]} ${l}`).join(', ')}.</p>` : ''}</section>`;
  }

  // ---------- Spielstand ----------
  function vStand() {
    const s = sum(), open = s.machines.filter(m => m[0] === 'e' && !m[14] && m[15] && !m[1].startsWith('Water')), PATH = '%LOCALAPPDATA%\\FactoryGame\\Saved\\SaveGames';
    return `<section class="s"><h2>Spielstand laden</h2><ol><li>Speichere im Spiel.</li><li>Öffne im Windows-Explorer diesen Ordner und darin den Ordner mit der langen Nummer:<br><code>${PATH}</code> <button data-a="copy" data-v="${esc(PATH)}">Kopieren</button></li><li>Lade die neueste <code>.sav</code>-Datei hier hoch.</li></ol><div class="row"><label class="btn light" for="file">Spielstand laden</label>${s.demo ? '' : '<button data-a="reset">Spielstand entfernen</button>'}</div><p class="mute">Die Datei bleibt in deinem Browser und wird nicht verändert. Große Spielstände brauchen einen PC, auf dem Handy reicht der Speicher oft nicht.</p></section>
    ${s.demo ? '' : `<section class="s"><h2>Gelesen</h2><div class="stats"><div><span class="big">${nf(s.machines.length)}</span>Maschinen</div><div><span class="big">${s.done}</span>Aufzugphasen fertig</div><div><span class="big">${nf(A.rec.size)}</span>freie Rezepte</div><div><span class="big">${nf(s.schem.filter(x => /^\d-/.test(x)).length)}</span>Meilensteine</div></div>${s.mods ? `<p>Dieser Spielstand nutzt ${s.mods} Mods. Teile und Maschinen aus Mods rechne ich nicht mit.</p>` : ''}</section>`}
    <section class="s"><h2>Deutsche Namen</h2><p>Lade die Sprachdatei aus deiner Installation, dann heißen Teile und Maschinen wie im Spiel:<br><code>Satisfactory\\CommunityResources\\Docs\\de-DE.json</code></p><div class="row"><label class="btn" for="lang">Sprachdatei laden</label><input type="file" id="lang" accept=".json" class="vh">${Object.keys(S.names).length ? '<button data-a="en">Englische Namen</button>' : ''}<span id="langmsg" class="mute">${Object.keys(S.names).length ? 'Eigene Namen sind aktiv.' : ''}</span></div></section>
    ${open.length ? `<section class="s"><h2>Reinheit der Vorkommen</h2><p class="mute">Sie steht nicht im Spielstand. Bis du sie setzt, rechne ich mit „normal“.</p><div class="cards">${open.slice(0, 60).map(m => `<label class="card f"><span>${esc(bn(m[1]))}${m[5] ? ', ' + esc(nm(m[5])) : ''}<br>${esc(siteName(A.sites.find(x => x.ms.includes(m))))}</span><select data-c="pur" data-k="${esc(m[15])}" id="pur_${esc(m[15])}">${[[0, 'unbekannt'], [1, 'unrein'], [2, 'normal'], [3, 'rein']].map(([v, l]) => `<option value="${v}"${(S.pur[m[15]] || 0) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div></section>` : ''}`;
  }

  // ---------- Ablauf ----------
  const V = { ziele: vZiele, planer: vPlaner, fabrik: vFabrik, strom: vStrom, spielstand: vStand }, view = () => V[location.hash.slice(1)] ? location.hash.slice(1) : 'ziele';
  function body() { const f = document.activeElement?.id, v = view(); $('#main').innerHTML = V[v](); document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.hash === '#' + v)); if (f) document.getElementById(f)?.focus({ preventScroll: true }); }
  function render() { head(); map(); body(); }
  function goto(v) { if (view() === v) body(); else location.hash = v; $('#tabs').scrollIntoView({ block: 'start' }); }
  const keep = g => ({ id: g.id, type: g.type, title: g.title, item: g.item, rate: g.rate, why: g.why });

  const ACT = {
    tip() { tip++; head(); },
    goal(v) { const i = S.goals.findIndex(g => g.id === v), g = G.find(x => x.id === v); if (i < 0 && g) S.goals.push(keep(g)); save(); head(); body(); },
    drop(v) { undo = S.goals; S.goals = S.goals.filter(g => g.id !== v); save(); head(); body(); },
    undo() { S.goals = undo; undo = null; save(); head(); body(); },
    filter(v) { filter = v; open = ''; body(); }, all() { open = 'all'; body(); },
    own() { const i = byName($('#ownitem').value), r = +$('#ownrate').value; if (!i || !(r > 0)) { $('#ownmsg').hidden = false; return; } S.goals = S.goals.filter(g => g.id !== 'own:' + i); S.goals.push({ id: 'own:' + i, type: 'eigen', item: i, rate: r }); save(); body(); },
    plan(v) {
      const g0 = S.goals.find(g => g.id === v), g = live(g0); let t;
      if (g.parts) t = g.parts.filter(p => p.left && !(p.item in Core.rawCost)).map(p => [p.item, +(p.left / S.hours / 60).toFixed(3)]);
      else t = [[g.item, g.jam ? Math.max(1, +(g.jam.k === 'few' ? g.jam.gap : A.bal[g.item]?.cm || 10).toFixed(1)) : g0.rate || 5]];
      S.plan.t = t; S.plan.built = {}; save(); goto('planer');
    },
    built(v, el) { S.plan.built[v] = el.checked; el.closest('.li').classList.toggle('done', el.checked); save(); },
    tdel(v) { S.plan.t.splice(+v, 1); save(); body(); }, clear() { S.plan.t = []; S.plan.built = {}; save(); body(); },
    site(v) { open = v; goto('fabrik'); },
    copy(v, el) { navigator.clipboard?.writeText(v).then(() => { el.textContent = 'Kopiert'; }, () => {}); },
    reset(v, el) { if (el.dataset.sure) { S.sum = null; S.pur = {}; save(); calc(); render(); } else { el.dataset.sure = 1; el.textContent = 'Wirklich entfernen?'; } },
    en() { S.names = {}; save(); calc(); render(); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) ACT[b.dataset.a](b.dataset.v, b); });
  document.addEventListener('change', async e => {
    const el = e.target, c = el.dataset.c, k = el.dataset.k, P = S.plan;
    if (el.id === 'file' && el.files[0]) { await load(el.files[0]); el.value = ''; return; }
    if (el.id === 'lang' && el.files[0]) return lang(el.files[0]);
    if (el.id === 'hours') { S.hours = +el.value; save(); return; }
    if (!c) return;
    if (c === 'tnew') { const i = byName(el.value); if (!i) return; P.t.push([i, 10]); } else if (c === 'ti') { const i = byName(el.value); if (i) P.t[k][0] = i; } else if (c === 'tr') P.t[k][1] = Math.max(0, +el.value);
    else if (c === 'mode') P.mode = el.value; else if (c === 'clock') P.clock = +el.value; else if (c === 'alt') P.alt = el.checked; else if (c === 'reuse') P.reuse = el.checked;
    else if (c === 'sname') { const t = el.value.trim(); if (t) S.site[k] = t; else delete S.site[k]; map(); } else if (c === 'mw') S.mw = Math.max(1, +el.value);
    else if (c === 'tritem') { const i = byName(el.value); if (i) S.tr.item = i; } else if (c === 'trrate') S.tr.rate = Math.max(1, +el.value); else if (c === 'trmin') S.tr.min = Math.max(.5, +el.value); else if (c === 'trkind') S.tr.kind = el.value;
    else if (c === 'pur') { S.pur[k] = +el.value; calc(); head(); save(); return; }
    save(); body();
  });
  document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; $('#bal').innerHTML = balRows(Object.entries(A.bal).filter(([i]) => GD.items[i] && nm(i).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b[1].starve - a[1].starve || (a[1].pm - a[1].cm) - (b[1].pm - b[1].cm))); } });
  $('#map').addEventListener('click', e => { const b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, n = hit.map(h => [Math.hypot(h[0] - x, h[1] - y), h[2]]).sort((p, r) => p[0] - r[0])[0]; if (n && n[0] < 90) ACT.site(n[1]); });
  addEventListener('hashchange', body);
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /\.sav$/i.test(f.name)); if (f) load(f); });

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
    const L = $('#load'), t = $('#loadtext'), b = $('#loadbar'); L.hidden = false; b.style.width = '0'; t.textContent = `Lese ${f.name} …`;
    try {
      const s = await read(await f.arrayBuffer(), f.name.replace(/\.sav$/i, ''), p => { b.style.width = p * 100 + '%'; t.textContent = `Lese ${f.name}: ${nf(p * 100)} %`; });
      const before = S.goals.filter(g => S.sum && Core.isDone(GD, S.sum, A, g)).length; S.sum = s; tip = 0; open = ''; calc(); save(); render();
      const now = S.goals.filter(g => Core.isDone(GD, S.sum, A, g)).length; t.textContent = `${s.name} ist geladen.` + (now > before ? ` ${now - before} deiner Ziele ${now - before > 1 ? 'sind' : 'ist'} erledigt.` : ''); b.style.width = '100%'; setTimeout(() => { L.hidden = true; }, 6000);
    } catch (err) { b.style.width = '0'; t.textContent = `${f.name} ließ sich nicht lesen. Speichere im Spiel neu und versuch es noch einmal. (${err.message.slice(0, 140)})`; }
  }
  async function lang(f) {
    try {
      const b = await f.arrayBuffer(), u = new Uint8Array(b), t = new TextDecoder(u[0] === 255 && u[1] === 254 ? 'utf-16le' : 'utf-8').decode(b), N = {}, sh = c => c.replace(/^(Desc_|Recipe_|Build_|BP_)/, '').replace(/_C$/, '');
      for (const g of JSON.parse(t.replace(/^\uFEFF/, ''))) for (const c of g.Classes || []) { const n = c.mDisplayName, k = sh(c.ClassName || ''); if (!n) continue; if (/^Recipe_/.test(c.ClassName)) { if (GD.recipes[k]) N['R:' + k] = n.replace(/^Alternativ\w*:\s*/, ''); } else if (/^Build_/.test(c.ClassName)) { if (GD.bld[k]) N['B:' + k] = n; } else if (GD.items[k]) N[k] = n; }
      if (!Object.keys(N).length) throw 0; S.names = N; save(); calc(); render();
    } catch { $('#langmsg').textContent = 'Das ist keine passende Sprachdatei.'; }
  }

  calc(); render(); new ResizeObserver(map).observe($('#map')); document.fonts?.ready.then(map); sync();
  if ($('#file').files[0]) load($('#file').files[0]);
  if (location.hostname.endsWith('.github.io') || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {}); // offline nutzbar
})();
