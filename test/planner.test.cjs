const assert = require('assert');
const P = require('../docs/planner.js');
// Handgetippte Rezepte aus dem Spiel, unabhängig von den Spieldaten
const recipes = {
  IronIngot: { t: 2, i: { OreIron: 1 }, o: { IronIngot: 1 }, m: 'Smelter', mw: 4 },
  IronPlate: { t: 6, i: { IronIngot: 3 }, o: { IronPlate: 2 }, m: 'Constructor', mw: 4 },
  IronRod: { t: 4, i: { IronIngot: 1 }, o: { IronRod: 1 }, m: 'Constructor', mw: 4 },
  Screw: { t: 6, i: { IronRod: 1 }, o: { Screw: 4 }, m: 'Constructor', mw: 4 },
  RIP: { t: 12, i: { IronPlate: 6, Screw: 12 }, o: { RIP: 1 }, m: 'Assembler', mw: 15 },
  Plastic: { t: 6, i: { Oil: 3 }, o: { Plastic: 2, HOR: 1 }, m: 'Refinery', mw: 30 },
};
const rawCost = { OreIron: 0.1, Oil: 1 };
const near = (a, b, t = 1e-4) => assert(Math.abs(a - b) < t, `${a} != ${b}`);

let r = P.plan({ recipes, targets: { RIP: 5 }, rawCost });
near(r.raw.OreIron, 60);
const n = Object.fromEntries(r.steps.map(s => [s.id, s.n]));
near(n.RIP, 1); near(n.IronPlate, 1.5); near(n.Screw, 1.5); near(n.IronRod, 1); near(n.IronIngot, 2);

r = P.plan({ recipes, targets: { RIP: 5 }, supply: { Screw: 60 }, rawCost });
near(r.reuse.Screw, 60); near(r.raw.OreIron, 45);

r = P.plan({ recipes, targets: { Plastic: 20 }, rawCost });
near(r.raw.Oil, 30); near(r.extra.HOR, 10);

r = P.plan({ recipes, targets: { Motor: 5 }, rawCost });
near(r.missing.Motor, 5);

assert.deepStrictEqual(P.machines(1.5), { count: 2, clock: 0.75 });
near(P.power(4, 1, 2.5), 13.43, 0.01);
const seq = P.order(P.plan({ recipes, targets: { RIP: 5 }, rawCost }).steps).map(s => s.id);
assert(seq.indexOf('IronIngot') < seq.indexOf('IronRod') && seq.indexOf('IronRod') < seq.indexOf('Screw') && seq.at(-1) === 'RIP', seq.join());
console.log('Planer: alle Tests bestanden');
