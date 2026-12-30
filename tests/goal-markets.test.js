'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../app/goal-markets'),M=require('../app/goal-budget'),H=require('../app/household');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
const h=H.defaults,c=M.example(h.start),plans=M.compare(h,c);
const year=(e,g)=>({equity:Array(12).fill(e),gilt:Array(12).fill(g)});
test('all goals in both schedules see the same path and get deposits after the return',()=>{
  const cfg={cap:100,rate:0,goals:[{name:'First',due:h.start,target:200,saved:100},
    {name:'Second',due:'2027-02',target:300,saved:100}],events:[]};
  const z=S.run(M.compare(h,cfg),[[year(100,0)],[year(-50,0)]],100,0);
  assert.deepEqual(z.pairs,{both:1,priority:0,shared:0,neither:1});
  const [a,b]=z.plans;
  assert.deepEqual(a.gaps,[0,225]);
  assert.deepEqual(b.gaps,[0,250]);
  assert.equal(a.goals[0].median,225);
});
test('zero growth reproduces affordable ledger exactly and a fee is applied only on invested cash',()=>{
  const flat=[Array(5).fill(year(0,0))];
  const z=M.compare(h,{...c,rate:0});
  const a=S.run(z,flat,0,0),b=S.run(z,flat,0,1);
  a.plans.forEach((s,i)=>{
    assert.equal(s.goals.length,3);
    s.goals.forEach((g,j)=>{
      assert.ok(Math.abs(g.median-z[s.key].goals[j].value)<1e-6);
      assert.ok(g.median>b.plans[i].goals[j].median);
    });
  });
});
test('joint coverage accounts for unpaid bills even with every target covered',()=>{
  const z=M.compare({...h,cash:0,pay:0},{...c,goals:[{name:'A',target:100,saved:100,due:h.start}]});
  for(const p of S.run(z,[[year(0,0)]],60,0).plans){
    assert.equal(p.hits,1);assert.equal(p.joint,0);
  }
});
test('real paired sample has identical results on rerun and all counts reconcile',()=>{
  const z=S.simulate(data,plans,60,.5);
  assert.deepEqual(z.pairs,{both:223,priority:2172,shared:2,neither:1603});
  assert.deepEqual(z.pairs,S.simulate(data,plans,60,.5).pairs);
  for(const p of z.plans){
    assert.equal(p.hits,p.gaps.filter(x=>!x).length);
    assert.equal(p.hits,z.pairs.both+z.pairs[p.key]);
    for(const g of p.goals){
      assert.ok(g.hits>=p.hits);
      assert.ok(g.p10<=g.median&&g.median<=g.p90);
    }
  }
  assert.equal(z.csv.at(-1)[0],4000);
});
test('no missing months or invalid costs are silently accepted',()=>{
  assert.throws(()=>S.run(plans,[[year(5,0)]],60,0));
  for(const [a,b] of [[-1,0],[101,0],[50,-1],[50,6],[50,NaN]])
    assert.throws(()=>S.run(plans,[[year(0,0)]],a,b));
});
