// Prüft die Auswertung am eingebauten Beispiel-Spielstand
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '../js/'), C = require(D + 'core.js'), demo = require(D + 'demo.js')();
const GD = JSON.parse(fs.readFileSync(D + 'data.json', 'utf8'));
for (const m of demo.machines) if (m[0] === 'p') assert(GD.recipes[m[5]], 'unbekanntes Rezept ' + m[5]); else assert(GD.items[m[5]], 'unbekanntes Teil ' + m[5]);
for (const p of C.PHASES.slice(1)) for (const i in p.c) assert(GD.items[i], i);
const A = C.analyze(GD, demo), G = C.goals(GD, demo, A), ids = G.map(g => g.id);
assert(ids.includes('phase:2') && !ids.includes('phase:3'), 'nur die nächste Aufzugphase');
assert(ids.includes('ms:3-4') && !ids.includes('ms:3-1') && !ids.includes('ms:5-1'), 'nur offene Meilensteine in freien Tiers');
const smart = G.find(g => g.id === 'phase:2').parts.find(p => p.item === 'SpaceElevatorPart_1');
assert.deepStrictEqual([smart.paid, smart.have, smart.left], [210, 38, 752]);
assert(ids.includes('power'), '300 MW bei 323 MW Volllast');
assert.strictEqual(A.bal.OreIron.pm, 240);
assert(!A.rec.has('IngotSteel') && A.rec.has('Rotor'), 'nur freigeschaltete Rezepte');
assert(C.isDone(GD, { ...demo, done: 2 }, A, { id: 'phase:2' }) && !C.isDone(GD, demo, A, { id: 'phase:2' }));
// Weg: Zutaten und Freischaltungen stehen immer vor dem Schritt, der sie braucht
const W = C.route(GD, demo, A, G.find(g => g.id === 'phase:2')), at = id => W.findIndex(x => x.id === id);
assert.strictEqual(W.at(-1).k, 'deliver');
assert(at('ms:3-4') >= 0 && at('ms:3-4') < at('auto:SpaceElevatorPart_2'), 'Stahl vor Versatile Framework');
assert(at('ms:4-1') >= 0 && at('ms:4-1') < at('auto:SpaceElevatorPart_3'), 'Tier 4 vor Automated Wiring');
assert.strictEqual(new Set(W.map(x => x.id)).size, W.length, 'kein Schritt doppelt');
for (const g of G) assert(C.route(GD, demo, A, g).length, 'Weg für ' + g.id);
// Forschungsplan
const RES = require(D + 'research.js'), labs = new Set(C.openLabs(GD, demo).map(m => m.id)), P = C.route(GD, demo, A, G.find(g => g.id === 'phase:2'), { ids: labs, must: new Set() });
assert(GD.mam.every(m => RES[m.id]) && Object.keys(RES).every(id => GD.mam.some(m => m.id === id)), 'jede Forschung ist eingeordnet');
const seen = new Set(demo.schem), booked = [];
for (const x of P) for (const m of x.list || (x.m ? [x.m] : [])) { if (RES[m.id]) { assert(RES[m.id].n.every(g => g.some(y => seen.has(y))), 'Voraussetzung vor ' + m.id); booked.push(m.id); } seen.add(m.id); }
assert(booked.length > 20 && new Set(booked).size === booked.length, 'keine Forschung doppelt');
assert.strictEqual(P.at(-1).k, 'deliver');
const used = {}; for (const x of P) for (const p of x.parts || []) used[p.item] = (used[p.item] || 0) + p.have;
for (const i in used) assert(used[i] <= (A.have[i] || 0), 'Lager wird nur einmal verteilt: ' + i);
for (const x of P) if (x.k === 'auto' && x.lab) assert(x.need >= x.lab);
assert(C.route(GD, demo, A, G.find(g => g.id === 'phase:2')).every(x => x.k !== 'lab'), 'ohne Auswahl keine Forschung');
console.log('Auswertung: alle Tests bestanden');
