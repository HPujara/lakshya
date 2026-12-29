'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const I=require('../app/income'),L=require('../app/engine'),P=require('../app/products');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
const plan={...L.defaults,defensive:'gilt'},hist=L.history(data,plan);
const close=(x,y)=>assert.ok(Math.abs(x-y)<Math.max(1e-6,Math.abs(y)*1e-11),x+' vs '+y);
const flat={equity:Array(12).fill(0),gilt:Array(12).fill(0)},paths=[Array(40).fill(flat)];
const p={...I.defaults.retire,spend:1000,cash:12000,inflation:0,fee:0,end:61};
test('Funding counts full payments even when the last payment empties savings',()=>{
  const z=I.run(p,paths);
  assert.equal(z.hits,1);assert.equal(z.final.mid,0);assert.equal(z.firstMiss,null);
  const short=I.run({...p,cash:11999},paths);
  assert.equal(short.firstMiss,12);assert.equal(short.rows[0].meanGap,1);
  assert.equal(short.extra,1);assert.equal(short.hits,0);
});
test('Pensions and annuities cover bills before withdrawals and never add principal',()=>{
  const z=I.run({...p,cash:0,pension:500,annuity:100000,payout:6},paths);
  assert.equal(z.hits,1);assert.equal(z.income.mid,1000);assert.equal(z.final.mid,0);
  const surplus=I.run({...p,cash:0,pension:1500,expense:900,when:1},paths);
  assert.equal(surplus.firstMiss,1);assert.equal(surplus.extra,400);
  assert.equal(surplus.final.mid,0);
});
test('One extra bill in the specified month and annual inflation',()=>{
  const z=I.run({...p,end:63,expense:100,when:2,inflation:10},paths);
  assert.equal(z.rows[0].meanGap,0);close(z.rows[1].meanGap,13300);
  close(z.rows[2].meanGap,14520);assert.equal(z.firstMiss,13);
  assert.equal(z.extra,27820);
});
test('Withdrawals happen at month start, before fee-adjusted growth',()=>{
  const strong={equity:[100,...Array(11).fill(0)],gilt:flat.gilt};
  const z=I.run({...p,equity:100},[[strong]]);
  assert.equal(z.final.mid,11000);
  const weak={equity:[-50,...Array(11).fill(0)],gilt:flat.gilt};
  assert.equal(I.run({...p,equity:100},[[weak]]).extra,11000);
});
test('NPS integration keeps cash and annuity paired, including across early exits',()=>{
  const q={mode:'products',...P.defaults.products,age:35,end:45};
  const d=L.sample(hist,plan,32);
  const z=P.project(q,d);
  for(let i=0;i<d.length;i++){
    const v=P.project(q,[d[i]]).last;
    close(z.openings[i].cash+z.openings[i].annuity,v.balance.mid);
    close(z.openings[i].cash,v.atMedian.cash);
  }
  const paired=I.run({...p,cash:999999,annuity:999999},[paths[0],paths[0]],
    [{cash:12000,annuity:0},{cash:0,annuity:200000}]);
  assert.equal(paired.hits,2);assert.equal(paired.final.high,0);
});
test('Independent retirement stream is repeatable and distinct from accumulation',()=>{
  const original=L.sample(hist,plan,5),retire=L.sample(hist,plan,5,I.seed);
  assert.deepEqual(retire,L.sample(hist,plan,5,I.seed));assert.notDeepEqual(retire,original);
  const a=I.compare(p,retire,null,hist[0]);
  assert.equal(a.tests.length,4);
  assert.equal(a.tests[3].median,I.run(p,[[hist[0]]]).final.mid);
  assert.deepEqual(a,I.compare(p,retire,null,hist[0]));
});
test('Reverse funding meets 90% to one rupee on manually funded and paired paths',()=>{
  const draws=L.sample(hist,plan,200,I.seed);
  const q={...I.defaults.retire,expense:120000,when:4};
  const linked=P.project({mode:'products',...P.defaults.products},L.sample(hist,plan,200)).openings;
  for(const accounts of [null,linked]){
    const z=I.run(q,draws,accounts);
    const trial=extra=>I.run({...q,cash:q.cash+extra},draws,accounts?.map(v=>({...v,cash:v.cash+extra})));
    assert.ok(z.extra>0);assert.ok(trial(z.extra).share>=.9);assert.ok(trial(z.extra-1).share<.9);
    for(let i=1;i<z.rows.length;i++)assert.ok(z.rows[i].funded<=z.rows[i-1].funded);
  }
});
test('Separate retirement ledger matches withdrawal timing and first unpaid month',()=>{
  const q={...I.defaults.retire,end:95,expense:300000,when:7,annuity:1200000,pension:5000};
  for(const path of L.sample(hist,plan,25,I.seed)){
    const z=I.run(q,[path]);
    let cash=q.cash,miss=null,payment=q.spend;
    for(let y=0;y<35;y++){
      let total=0;
      for(let m=0;m<12;m++){
        const due=Math.max(0,payment-11000+(y===6&&m===0?300000:0));
        total+=Math.max(0,due-cash);
        if(due>cash&&!miss)miss=y*12+m+1;
        cash=Math.max(0,cash-due);
        cash*=.4*(1+path[y].equity[m]/100)+.6*(1+path[y].gilt[m]/100);
        cash*=.995**(1/12);
      }
      close(z.rows[y].mid,cash);close(z.rows[y].meanGap,total);
      payment*=1.05;
    }
    assert.equal(miss,z.firstMiss);
  }
});
test('EPF interest includes opening balance and weights the twelve credits by 11 to zero months',()=>{
  const q={...I.defaults.epf,years:1,opening:10000,employee:600,employer:300,extra:100,rate:12};
  const z=I.epf(q);
  assert.equal(z.earned,1200+660);assert.equal(z.last.balance,23860);
  assert.equal(z.extraPaid,1200);assert.equal(z.extraGrowth,66);
  const b=I.epf({...q,years:2,raise:10});
  assert.equal(b.last.employee,660*12);assert.equal(b.last.employer,330*12);assert.equal(b.last.extra,1200);
});
test('EPF credits agree with a monthly running-balance calculation',()=>{
  const p=I.defaults.epf,z=I.epf(p);
  let bal=p.opening;
  for(const row of z.rows){
    let interest=0;
    for(let m=0;m<12;m++){
      interest+=bal*.08/12;
      bal+=(row.employee+row.employer+row.extra)/12;
    }
    bal+=Math.round(interest);
    assert.equal(bal,row.balance);
  }
  assert.equal(bal,5297697);
});
test('Quarterly payout, rollovers, reinvestment and discounted cash flows reconcile',()=>{
  const p={...I.defaults.deposit,amount:100000,rate:8,term:1,renewals:1,renewRate:4};
  const z=I.deposit(p);
  close(z.last.balance,100000*1.02**4*1.01**4);
  assert.equal(z.last.paid,12000);assert.equal(z.rows[3].distribution,2000);assert.equal(z.rows[4].distribution,1000);
  close(z.unchanged,100000*1.02**8);
  close(z.last.payoutPV,z.rows.reduce((a,r)=>a+r.distribution/(1.05**(r.quarter/4)),100000/1.05**2));
});
test('The insurance illustration aggregates same-bank balances including reinvested interest',()=>{
  const p={...I.defaults.deposit,amount:450000,other:50000,rate:0,renewals:0};
  const z=I.deposit(p);
  assert.equal(z.firstExcess,null);assert.equal(z.last.excess,0);
  assert.equal(I.deposit({...p,rate:4}).firstExcess,1);
  assert.equal(I.deposit({...p,other:50001}).firstExcess,0);
});
test('Invalid rates, ages, counts, expenses and misaligned histories fail',()=>{
  for(const change of [{age:61},{end:101},{equity:-1},{fee:6},{payout:Infinity},{when:3,expense:1},{cash:-2},{spend:0}]){
    assert.throws(()=>I.run({...p,...change},paths));
  }
  assert.throws(()=>I.run(p,paths,[]));assert.throws(()=>I.run(p,[[]]));
  assert.throws(()=>I.run(p,[[{equity:Array(12).fill(-100),gilt:flat.gilt}]]));
  for(const rate of [-1,5.001,21,NaN]){
    assert.throws(()=>I.deposit({...I.defaults.deposit,rate}));
    assert.throws(()=>I.epf({...I.defaults.epf,rate}));
  }
  assert.throws(()=>I.deposit({...I.defaults.deposit,term:.5}));
  assert.throws(()=>I.epf({...I.defaults.epf,years:0}));
});

test('Deposit interest tax is reserved before compounding across renewals',()=>{
  const z=I.deposit({...I.defaults.deposit,amount:100000,rate:8,renewRate:4,term:1,renewals:1,taxRate:25});
  close(z.effectiveRate,.26);
  close(z.rows[0].quarterTax,520);close(z.rows[0].netBalance,101480);
  close(z.last.netBalance,100000*1.0148**4*1.0074**4);
  close(z.last.interestTax,(z.last.netBalance-100000)*.26/.74);
  close(z.last.netPaid,8880);close(z.last.payoutTax,3120);
  close(z.last.netPayoutPV,z.rows.reduce((v,r)=>v+(r.quarter<=4?1480:740)/1.05**(r.quarter/4),100000/1.05**2));
  close(z.last.netToday,z.last.netBalance/1.05**2);
});
test('Zero tax preserves both original paths and tax cannot erode principal',()=>{
  const p=I.defaults.deposit,z=I.deposit({...p,taxRate:0});
  for(const r of z.rows){
    close(r.netPaid,r.paid);close(r.netBalance,r.balance);
    close(r.netPayoutPV,r.payoutPV);close(r.interestTax,0);
  }
  const flat=I.deposit({...p,rate:0,renewRate:0,taxRate:30});
  close(flat.last.netBalance,p.amount);close(flat.last.payoutTax,0);
  assert.equal(I.deposit({...p,taxRate:30}).firstExcess,z.firstExcess);
  for(const taxRate of [-1,30.01,NaN,Infinity,1.001])assert.throws(()=>I.deposit({...p,taxRate}));
});