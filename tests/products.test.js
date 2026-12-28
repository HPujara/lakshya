'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../app/products'),L=require('../app/engine');
require('../data/series');
const adult={mode:'products',...P.defaults.products};
const child={mode:'child',...P.defaults.child};
const exit=(amount,years=15,age=30)=>P.pensionExit('products',amount,age,years,50000);
const minor=(amount,years=13,age=5,paid=250000)=>P.pensionExit('child',amount,age,years,paid);
const flat={equity:Array(12).fill(0),gilt:Array(12).fill(0)};
const paths=[Array(40).fill(flat)];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('Normal entry under 60, 15 years or age 60, inclusive small-account relief',()=>{
  assert.equal(exit(800000,14).cash,160000);
  assert.equal(exit(800000,15).cash,800000);
  assert.equal(exit(800000,1,59).cash,800000);
  assert.equal(exit(800000,1,58).cash,160000);
  close(exit(800001).cash,640000.8);
  assert.equal(exit(500000,5).cash,500000);
  close(exit(500001,5).cash,100000.2);
  assert.throws(()=>exit(500000,1,60));
});
test('Alternative ₹6 lakh route is confined to its own bracket',()=>{
  assert.equal(exit(800000).alternative,null);
  assert.deepEqual(exit(800001).alternative,{cash:600000,deferred:200001});
  assert.deepEqual(exit(1200000).alternative,{cash:600000,deferred:600000});
  assert.equal(exit(1200001).alternative,null);
  assert.equal(exit(900000,3).alternative,null);
  assert.equal(exit(1200000).annuity,240000);
});
test('Vatsalya has a strict threshold at 18 and a separate pre-18 request rule',()=>{
  assert.equal(minor(799999.99).cash,799999.99);
  assert.equal(minor(800000).cash,640000);
  assert.equal(minor(800000).annuity,160000);
  assert.equal(minor(100000,2).cash,0);
  assert.equal(minor(100000,3).cash,62500);
  assert.equal(minor(10000,3).cash,10000);
  assert.equal(minor(100000,1,17).cash,100000);
  assert.throws(()=>minor(100000,14));
});
test('The three components always conserve the exit balance',()=>{
  for(const f of [exit,minor,n=>exit(n,3),n=>minor(n,3)]){
    for(const n of [0,1,450000,500000,500000.1,799999.99,800000,800000.1,1200001,2324567]){
      const z=f(n);
      close(z.cash+z.retained+z.annuity,n);
      assert.ok([z.cash,z.retained,z.annuity].every(x=>x>=0));
    }
  }
});
test('April opening, annual interest, fifth-day cutoff and nearest rupee',()=>{
  // 1,000 * (1 + ... + 12) * 12% / 12 = 780
  for(const base of [adult,child]){
    const p={...base,monthly:1000,rate:12};
    assert.equal(P.smallSavings(p).rows[1].interest,780);
    assert.equal(P.smallSavings({...p,early:false}).rows[1].interest,660);
    assert.equal(P.smallSavings({...p,monthly:1050,rate:10}).rows[1].interest,683);
    assert.equal(P.smallSavings({...p,monthly:12500}).rows[1].paid,150000);
    assert.ok(P.smallSavings({...p,monthly:12550}).reason);
    assert.ok(P.smallSavings({...p,monthly:1025}).reason);
  }
});
test('PPF at the first opening of year 7 uses closing year 3 and stops at first maturity',()=>{
  const p={...adult,age:30,rate:0,monthly:1000};
  assert.equal(P.smallSavings({...p,end:35}).cash,0);
  assert.equal(P.smallSavings({...p,end:36}).cash,18000);
  assert.equal(P.smallSavings({...p,end:45}).cash,72000);
  assert.equal(P.smallSavings({...p,end:46}).cash,192000);
  assert.equal(P.smallSavings(p).paid,192000);
  assert.equal(P.smallSavings(p).cash,192000);
});
test('Sukanya age eligibility, fee limit, school exception and maturity',()=>{
  const p={...child,monthly:1000,rate:0,age:0};
  assert.ok(P.smallSavings({...p,age:10}).reason);
  assert.equal(P.smallSavings({...p,age:9}).paid,108000);
  assert.equal(P.smallSavings({...p,end:17}).cash,0);
  assert.equal(P.smallSavings({...p,end:17,passed:true}).cash,90000);
  assert.equal(P.smallSavings({...p,fees:30000}).cash,30000);
  const s=P.smallSavings(p);
  assert.equal(s.paid,180000);assert.equal(s.cash,90000);
  assert.equal(s.rows[21].balance,180000);
});
test('Zero growth exposes a Tier I cash shortfall and a separate Tier II result',()=>{
  const z=P.project({...adult,monthly:5000,fee:0,end:40,need:400000},paths);
  assert.equal(z.last.balance.mid,600000);assert.equal(z.last.cash.mid,120000);
  assert.deepEqual(z.coverage,{need:400000,balanceHits:1,cashHits:0,meanMiss:280000});
  assert.ok(z.tier2);
  assert.equal(P.project({...adult,monthly:999},paths).tier2,false);
  assert.equal(P.project({...adult,monthly:1000},paths).tier2,true);
});
test('Cash is calculated before sorting so threshold reversals are reflected',()=>{
  const sample=[-1,0,.1].map(r=>[{equity:Array(12).fill(r),gilt:Array(12).fill(r)}]);
  const z=P.project({...adult,monthly:41666,fee:0,end:31,need:400000},sample);
  assert.ok(z.last.balance.mid<500000);
  assert.ok(z.last.cash.mid<z.last.atMedian.cash);
  assert.equal(z.coverage.cashHits,2);
  assert.equal(z.coverage.balanceHits,3);
});
test('The simulated balance matches a start-of-month ledger for each horizon',()=>{
  const p={...adult,end:70};
  const q={...L.defaults,defensive:'gilt'};
  const draws=L.sample(L.history(globalThis.LAKSHYA_DATA,q),q,25);
  for(const row of draws){
    const z=P.project(p,[row]);
    let amount=0;
    for(let y=0;y<40;y++){
      for(let m=0;m<12;m++){
        amount=(amount+5000)*(1+(.6*row[y].equity[m]+.4*row[y].gilt[m])/100)*.995**(1/12);
      }
      assert.ok(Math.abs(z.rows[y].balance.mid-amount)<amount*1e-12);
    }
  }
});
test('Invalid projections and incomplete market inputs cannot yield results',()=>{
  for(const change of [{age:60},{age:17},{end:71},{end:30},{monthly:499},{monthly:NaN},{fee:-1},{equity:76},{rate:1.123},{need:-1}]){
    assert.throws(()=>P.project({...adult,...change},paths));
  }
  for(const change of [{age:18},{end:19},{monthly:249},{equity:49},{fees:-1}])assert.throws(()=>P.project({...child,...change},paths));
  assert.throws(()=>P.project(adult,[]));
  assert.throws(()=>P.project(adult,[[flat]]));
  assert.throws(()=>P.project(child,[[{equity:Array(12).fill(Infinity),gilt:flat.gilt}]]));
});