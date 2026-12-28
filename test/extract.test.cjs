// Ab Spielstand-Version 60 verweisen Miner nur noch über ihre Komponentenliste auf das Inventar
const assert = require('assert'), fs = require('fs'), path = require('path');
const J = path.join(__dirname, '../js/'), X = require(J + 'extract.js'), GD = JSON.parse(fs.readFileSync(J + 'data.json', 'utf8'));
const M = 'L:P.Build_MinerMk1_C_1', ore = { pathName: '/Game/X/Desc_OreIron.Desc_OreIron_C' };
const miner = { typePath: '/Game/Build_MinerMk1.Build_MinerMk1_C', instanceName: M, type: 'SaveEntity', properties: { mExtractableResource: { value: { pathName: 'L:P.BP_ResourceNode1' } } }, components: [{ pathName: M + '.OutputInventory' }] };
const run = inv => X.run({ header: {}, levels: { a: { objects: [miner, { typePath: '/Script/FGInventoryComponent', instanceName: M + '.OutputInventory', type: 'SaveComponent', properties: inv }] } } }, GD).machines[0];
assert.strictEqual(run({ mInventoryStacks: { values: [{ properties: { Item: { value: { itemReference: ore } }, NumItems: { value: 88 } } }] } })[5], 'OreIron', 'Rohstoff aus dem Inventar');
assert.strictEqual(run({ mAllowedItemDescriptors: { values: [ore] } })[5], 'OreIron', 'Rohstoff bei leerem Inventar');
console.log('Auslesen: alle Tests bestanden');
