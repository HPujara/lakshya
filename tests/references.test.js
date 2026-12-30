'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/references');
require('../data/series');
const source=globalThis.LAKSHYA_DATA.references;
test('every annual window compounds exactly the selected observations',()=>{
  const x=source.indices;
  for(let i=x.start;i<=x.end;i++)for(let j=i;j<=x.end;j++){
    const result=M.indices(x,i,j);
    assert.equal(result.n,j-i+1);
    for(const s of result.series){
      let log=0;
      for(let year=i;year<=j;year++)log+=Math.log1p(x.returns[s.key][year-x.start]/100);
      assert.ok(Math.abs(s.wealth-100*Math.exp(log))<1e-8);
      assert.ok(Math.abs(s.cagr-100*Math.expm1(log/result.n))<1e-8);
      assert.equal(x.returns[s.key][s.year-x.start],s.worst);
    }
    assert.equal(M.indexCSV(result).at(-1)[0],j);
  }
});
test('invalid years and missing references fail closed',()=>{
  for(const [a,b] of [[2005,2010],[2025,2026],[2024,2010],[2018.5,2020]])
    assert.throws(()=>M.indices(source.indices,a,b));
  assert.throws(()=>M.fund(source,'unknown'));
  const bad=structuredClone(source);
  bad.funds.NIFTYBEES.observations[0].factor=1;
  assert.throws(()=>M.fund(bad,'NIFTYBEES'));
  bad.funds.GOLDBEES.observations.splice(1,1);
  assert.throws(()=>M.fund(bad,'GOLDBEES'));
});
test('all annual pairs use the previous December and retain missing benchmarks',()=>{
  for(const key of Object.keys(source.funds)){
    const z=M.fund(source,key);
    assert.equal(z.extreme.checked,true);
    assert.equal(z.annual.length,(z.rows.length-1)/12);
    assert.equal(Math.abs(z.extreme.premium),Math.max(...z.rows.map(r=>Math.abs(r.premium))));
    for(const r of z.annual){
      const a=z.rows.find(p=>p.date.startsWith((r.year-1)+'-12'));
      const b=z.rows.find(p=>p.date.startsWith(r.year+'-12'));
      assert.ok(Math.abs(r.nav-100*(b.nav-a.nav)/a.nav)<1e-8);
      assert.ok(Math.abs(r.price-100*(b.close-a.close)/a.close)<1e-8);
      if(z.benchmark)assert.equal(r.gap,r.nav-r.index);
      else assert.deepEqual([r.gap,r.index],[null,null]);
    }
    const csv=M.navCSV(source,z);
    assert.equal(csv.at(-1)[0],'2025-12-31');
    assert.equal(csv.at(-1).at(-1),'Yes');
    assert.ok(csv.some(r=>r.includes(globalThis.LAKSHYA_DATA.etfs[key].sha256)));
  }
});

test('all replay windows match independently accumulated contributions for all seven indices',()=>{
  const points=source.history.points;
  for(let i=0;i<points.length;i++)for(let j=i;j<points.length;j++){
    const z=M.replay(source,'next50',points[i].date.slice(0,7),points[j].date.slice(0,7),30000,2500);
    assert.equal(z.paid,30000+2500*(j-i+1));
    assert.equal(z.series.length,7);
    for(const s of z.series){
      let factor=1,amount=0;
      for(let k=j;k>=i;k--){
        factor*=1+points[k].returns[s.id]/100;
        amount+=2500*factor;
      }
      assert.ok(Math.abs(s.balance-amount-30000*factor)<1e-7);
    }
  }
});
test('repo rate changes only affect the historical context',()=>{
  const run=s=>M.replay(s,'small250','2025-01','2025-12',0,5000);
  const z=run(source),alt=structuredClone(source);
  for(const p of alt.history.points){p.prior=4;p.repo=4;p.since='2022-01-01';}
  assert.equal(z.selected.balance,run(alt).selected.balance);
  assert.equal(z.selected.balance.toFixed(2),'61511.13');
  assert.deepEqual(z.selected.rows.filter(r=>r.change).map(r=>r.change),[-25,-25,-50,-25]);
  const csv=M.replayCSV(source,z);
  assert.equal(csv.at(-1)[0],'Nifty Smallcap 250');
  assert.equal(csv.at(-1).at(-1),'2025-12-05');
  assert.equal(csv.at(-1)[1],'2025-11-28');
});
test('replay rejects invalid amounts, missing returns, future rate dates and broken joins',()=>{
  const run=(s=source,a=100,b=0)=>M.replay(s,'nifty50','2025-01','2025-12',a,b);
  for(const x of [Infinity,-1,0,1.5,NaN,1000000001])assert.throws(()=>run(source,0,x));
  assert.throws(()=>M.replay(source,'next50','2024-01','2023-12',100,50));
  for(const change of [{since:'2026-01-01'},{previous:'2025-11-29'},{returns:{}},{prior:null}]){
    const alt=structuredClone(source);
    Object.assign(alt.history.points.at(-1),change);
    assert.throws(()=>run(alt));
  }
});
