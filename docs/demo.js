// Erfundener Beispiel-Spielstand (Tier 3/4), damit die App beim ersten Öffnen etwas zeigt.
const demoSave = () => {
  const ms = [], add = (t, k, n, x, y, r, o = {}) => { for (let i = 0; i < n; i++) ms.push([t, k, x + (i % 8) * 11, y + Math.floor(i / 8) * 14, 0, r, o.c || 1, 1, o.u ?? 1, o.net ?? 1, o.st || 0, o.w || '', o.mw || 0, o.rate || 0, 2, '']); };
  add('e', 'MinerMk1', 4, -640, 1210, 'OreIron', { mw: 5, rate: 60 }); add('p', 'SmelterMk1', 8, -600, 1260, 'IngotIron', { mw: 4 });
  add('p', 'ConstructorMk1', 5, -600, 1300, 'IronPlate', { mw: 4, u: .95 }); add('p', 'ConstructorMk1', 6, -600, 1330, 'IronRod', { mw: 4 }); add('p', 'ConstructorMk1', 3, -540, 1360, 'Screw', { mw: 4 });
  add('p', 'AssemblerMk1', 2, -600, 1395, 'IronPlateReinforced', { mw: 15, u: .92 }); add('p', 'AssemblerMk1', 3, -560, 1395, 'Rotor', { mw: 15, u: .4, st: 1, w: 'IronScrew' });
  add('p', 'AssemblerMk1', 2, -520, 1395, 'SpaceElevatorPart_1', { mw: 15, u: .35, st: 1, w: 'Rotor' }); add('p', 'AssemblerMk1', 2, -480, 1395, 'ModularFrame', { mw: 15, u: .7, st: 1, w: 'IronPlateReinforced' });
  add('e', 'MinerMk1', 2, 240, 1580, 'OreCopper', { mw: 5, rate: 60 }); add('p', 'SmelterMk1', 4, 270, 1610, 'IngotCopper', { mw: 4 }); add('p', 'ConstructorMk1', 5, 270, 1640, 'Wire', { mw: 4, u: .5, st: 2 }); add('p', 'ConstructorMk1', 2, 270, 1670, 'Cable', { mw: 4, u: .5, st: 2 });
  add('e', 'MinerMk1', 2, -210, 820, 'Stone', { mw: 5, rate: 60 }); add('p', 'ConstructorMk1', 2, -180, 850, 'Concrete', { mw: 4 });
  add('e', 'MinerMk1', 2, 560, 740, 'Coal', { mw: 5, rate: 60 }); add('e', 'WaterPump', 1, 640, 760, 'Water', { mw: 20, rate: 120 }); add('g', 'GeneratorCoal', 4, 590, 790, 'Coal', { mw: 75 });
  return {
    v: 1, demo: 1, name: 'Beispielwelt', file: 'Beispiel', sec: 51300, date: 0, build: 0, sv: 0, mods: 0, done: 1, target: 2, paid: { SpaceElevatorPart_1: 210 },
    schem: ['Tutorial1', 'Tutorial1_5', 'Tutorial2', 'Tutorial3', 'Tutorial4', 'Tutorial5', '1-1', '1-2', '1-3', '2-1', '2-2', '2-5', '3-2', '3-1'], active: '3-4', paidOff: {}, recipes: [],
    store: { IronPlate: 1840, IronRod: 1210, IronScrew: 420, Wire: 2600, Cable: 900, Cement: 1350, IronPlateReinforced: 310, Rotor: 96, ModularFrame: 64, SpaceElevatorPart_1: 38, IronIngot: 400, CopperIngot: 350 }, depot: {}, player: {}, drives: 1, coupons: 6,
    counts: { ConveyorBeltMk1: 148, ConveyorBeltMk2: 36, PowerPoleMk1: 41 }, vehicles: {}, players: [[-470, 1260]], net: [{ id: 1, now: 262, max: 323, cap: 300, bat: 0, bio: 0, off: 0 }], machines: ms
  };
};
if (typeof module !== 'undefined') module.exports = demoSave;
