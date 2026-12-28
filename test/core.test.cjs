// Prüft die Auswertung am eingebauten Beispiel-Spielstand
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '../docs/'), C = require(D + 'core.js'), demo = require(D + 'demo.js')();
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
console.log('Auswertung: alle Tests bestanden');
