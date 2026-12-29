'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../app/engine'),I=require('../app/income'),A=require('../app/projection');
const R=require('../research/stability'),S=require('../research/alternatives');
require('../data/series');require('../data/validation');
const data=globalThis.LAKSHYA_DATA,z=globalThis.GOAL_VALIDATION;
test('Every stream keeps its nested prefixes and the original planner paths',()=>{
  const p=A.defaults;
  const x=A.paths(data,p,50),y=A.paths(data,p,500,L.seed);
  assert.deepEqual(x.sample,y.sample.slice(0,50));
  assert.notDeepEqual(x.sample,A.paths(data,p,50,L.seed+104729).sample);
  assert.equal(new Set(z.stability.rows.map(r=>r.seed)).size,8);
  assert.equal(z.stability.rows.length,32);
  assert.deepEqual(R.summarize(z.stability.rows),z.stability.summary);
  for(const k of R.metrics)assert.equal(z.stability.summary[3].stats[k].change,0);
});
test('Reference run reconciles Family, By age and manual retirement',()=>{
  const row=z.stability.rows.find(r=>r.seed===L.seed&&r.n===4000);
  const p=L.defaults,h=L.history(data,p);
  assert.equal(row.joint,L.family(p,{target:500000,years:8,saved:100000},L.sample(h,p),9100).both/4000);
  assert.equal(row.wealth,A.run(A.defaults,A.paths(data,A.defaults),false).median);
  const result=I.run(I.defaults.retire,L.sample(L.history(data,p,true),p,4000,I.seed),null,{trace:false});
  assert.equal(row.coverage,result.share);assert.equal(row.miss,result.firstMiss);
  assert.equal(z.stability.summary[2].stats.coverage.flagged,true);
});
test('Null conditional timings are never treated as zero months',()=>{
  const rows=z.stability.rows.map(r=>({...r,miss:null}));
  const stats=R.summarize(rows)[0].stats.miss;
  assert.deepEqual(stats,{low:null,high:null,spread:null,change:null,flagged:true});
});
test('Regimes partition the 18 years, transitions are smoothed and all three assets stay paired',()=>{
  const d=S.alternate(data,'regime',50,12);
  const {groups,high}=S.regimes(d);
  assert.deepEqual(groups.map(a=>a.length),[9,9]);
  assert.ok(high.every(v=>v>0&&v<1));
  assert.deepEqual(d.sample,S.alternate(data,'regime',50,12).sample);
  for(const path of d.sample)for(const year of path)assert.ok(year<18);
  assert.throws(()=>S.alternate(data,'bad',5,1));
});
test('Tail stress keeps each source year and applies a common volatility multiplier',()=>{
  const orig=S.alternate(data,'blocks',20,103,40),d=S.alternate(data,'tails',20,103,40);
  for(const k of ['equity','gold','gilt']){
    const logs=orig[k].flat().map(x=>Math.log1p(x/100));
    const m=logs.reduce((a,b)=>a+b)/logs.length;
    d.sample.forEach((path,i)=>path.forEach((year,j)=>{
      assert.equal(year%18,orig.sample[i][j]);
      const expected=m+(logs[12*(year%18)]-m)*(year>=18?Math.sqrt(3.4975):.85);
      assert.ok(Math.abs(Math.log1p(d[k][year][0]/100)-expected)<1e-10);
    }));
  }
  const [a,,b]=z.alternatives.models;
  assert.ok(b.excess>a.excess);
  assert.equal(a.coverage,.394);
});
