'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const costs=require('../app/dollar-costs');
const M=require('../app/references');
require('../data/series');
const source=globalThis.LAKSHYA_DATA.references;

test('Dollar bill totals and opening budget handle a December to January boundary',()=>{
  const sample={months:[['2024-12',80],['2025-01',90],['2025-02',60]]};
  const z=costs(sample,'2024-12','2025-02',100);
  assert.equal(z.total,23000);
  assert.equal(z.budget,24000);
  assert.equal(z.difference,-1000);
  assert.deepEqual(z.years,[[2024,1,8000,0],[2025,2,15000,-1000]]);
  assert.equal(z.highest.month,'2025-01');
  assert.equal(z.csv.at(-1).at(-1),23000);
});
test('Monthly FX history is intact and excluded months do not affect the budget',()=>{
  const fx=source.fx;
  const z=costs(fx,'2005-12','2025-12',1);
  assert.equal(z.rows.length,241);
  assert.equal(z.years.length,21);
  assert.equal(costs(fx,'2025-12','2025-12',100).total,9003.5);
  for(const bad of [0,1.2,NaN,1000001])assert.throws(()=>costs(fx,'2024-01','2024-03',bad));
  for(const months of [[['2025-01',84],['2025-03',82]],[['2025-01',NaN],['2025-03',82]]])
    assert.throws(()=>costs({months},'2025-01','2025-03',1));
});
test('Listed trusts stay in the shorter monthly replay and carry a separate source hash',()=>{
  const z=M.replay(source,'trusts','2025-12','2025-12',0,10000);
  assert.equal(z.selected.balance,9961);
  assert.equal(source.indices.labels.trusts,undefined);
  assert.equal(source.indices.returns.trusts,undefined);
  assert.ok(M.replayCSV(source,z).some(row=>row.includes(source.history.trustHash)));
});
