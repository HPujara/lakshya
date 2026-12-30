'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../app/benchmarks');
require('../data/series');
const d=globalThis.LAKSHYA_DATA,s=d.benchmarks;
test('debt comparisons use monthly fund changes and the return column of every dashboard',()=>{
  for(const key of Object.keys(s.labels)){
    const z=B.compare(s,key,'2023-06','2025-12');
    assert.equal(z.rows.length,31);
    assert.deepEqual(z.rows.map(r=>r.a),d.gilt.months.flat().slice(-31));
    assert.deepEqual(z.rows.map(r=>r.b),s.debt.map(p=>p[key].pct));
    assert.equal(z.csv.at(-1).at(-1),'2025-12-31');
    assert.equal(Math.abs(z.widest.gap),Math.max(...z.rows.map(r=>Math.abs(r.gap))));
  }
});
test('gold comparison matches endpoint prices and includes the preceding close',()=>{
  for(let i=1;i<s.gold.length;i++){
    const z=B.compare(s,'gold',s.gold[i].date.slice(0,7),'2025-12');
    for(const [k,v] of [['bees',z.left],['hdfc',z.right]])
      assert.ok(Math.abs(v-100*s.gold.at(-1)[k]/s.gold[i-1][k])<1e-8);
    assert.equal(z.rows.length,181-i);
  }
});
test('bad comparison inputs do not substitute another index or cross gaps',()=>{
  assert.throws(()=>B.compare(s,'???','2023-06','2025-12'));
  const copy=structuredClone(s);
  copy.debt.splice(3,1);
  assert.throws(()=>B.compare(copy,'short','2023-06','2025-12'));
  copy.gold[5].bees=0;
  assert.throws(()=>B.compare(copy,'gold','2011-01','2025-12'));
});
