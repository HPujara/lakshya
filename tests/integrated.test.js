'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Y=require('../app/year-tax'),A=require('../app/adaptive'),G=require('../app/goal-markets');
const H=require('../app/household'),B=require('../app/goal-budget'),guide=require('../app/guide');
const near=(v,w)=>assert.ok(Math.abs(v-w)<.000001,v+' vs '+w);
const eq=(st,lt)=>({kind:'equity',st,lt});
test('Marginal bands, rebate ceiling and relief apply once for ordinary taxable income',()=>{
  [0,0,20000,60000,120000,200000,300000,420000].forEach((t,i)=>assert.equal(Y.slabs(i*400000).tax,t));
  assert.equal(Y.annual(1200000,[]).base.tax,0);
  near(Y.annual(1210000,[]).base.tax,10400);
  near(Y.annual(1600000,[]).base.tax,124800);
  near(Y.annual(500000,[eq(50000,0)]).final.tax,10400);
});
test('Losses across holdings respect term, and the equity threshold is shared',()=>{
  const z=Y.annual(1500000,[eq(30000,80000),eq(0,110000),{kind:'gold',st:-10000,lt:7000},eq(0,-9000)]);
  near(z.amounts.eqShort,20000);near(z.amounts.eqLong,188000);
  near(z.final.excluded,125000);near(z.change,1.04*(4000+63000*.125));
  const a=Y.annual(1500000,[eq(40000,-200000)]);
  near(a.change,8320);near(a.carry,200000);
});
test('Brought losses age out, oldest first after current offsets',()=>{
  const z=Y.annual(1600000,[eq(9500,10000),eq(-1500,0)],
    [{year:2025,st:3000,lt:18000},{year:2018,st:9000,lt:8000}]);
  near(z.expires,0);near(z.carry,20000);near(z.change,0);
  assert.equal(z.ledger[1].year,2018);
  assert.equal(z.ledger[1].leftLT,0);
  assert.equal(z.ledger[2].leftLT,17000);
  const b=Y.annual(1600000,[eq(8000,10000)],[{year:2018,st:11000,lt:8000}]);
  near(b.expires,1000);near(b.carry,0);
});
test('Ordinary short gains use actual remaining bands and the net change includes lost rebates',()=>{
  const a=Y.annual(1200000,[{kind:'debt',st:10000,lt:0}]);
  near(a.change,10400);near(a.base.tax,0);
  const b=Y.annual(1590000,[{kind:'debt',st:20000,lt:0}]);
  near(b.change,3500*1.04);
});
test('Reject unsupported income, rates and prior years',()=>{
  for(const amount of [5e6+1,-1,NaN])assert.throws(()=>Y.annual(amount,[]));
  for(const row of [eq(NaN,0),eq(3000000,3000000),{kind:'test',st:0,lt:0}])assert.throws(()=>Y.annual(1400000,[row]));
  for(const year of [2017,2026,2024.1])assert.throws(()=>Y.annual(1400000,[],[{year,st:1,lt:0}]));
  assert.throws(()=>Y.annual(300000,[eq(100,0)]));
  assert.throws(()=>Y.annual(400000,[],Array(2).fill({year:2018,st:300,lt:0})));
});
const draw=(a,b)=>Array.from({length:5},()=>({equity:Array(12).fill(a),gilt:Array(12).fill(b)}));
const plans=B.compare(H.defaults,B.example(H.defaults.start));
const draws=[draw(-4,.4),draw(4,-.2),draw(0,0),draw(.5,.3)];
test('Same monthly cash across strategies and parity with existing model at zero reserve',()=>{
  const z=A.compare(plans.shared,draws,60,.5,0,5);
  const prior=G.run(plans,draws,60,.5).plans[1];
  const budget=plans.shared.rows.reduce((s,r)=>s+r.one,0);
  for(const s of z.policies){
    near(s.goals.reduce((a,g)=>a+g.paid,0),budget);
    assert.equal(s.hits,z.policies[0].hits+s.won-s.lost);
    assert.equal(s.held,0);
  }
  prior.gaps.forEach((v,i)=>near(v,z.policies[0].gaps[i]));
  assert.ok(z.policies[2].trades>0);
});
test('Reserve affects gains alone, with deposits after the month return',()=>{
  const plan={goals:[{name:'Test',saved:100,target:170,end:0}],rows:[{one:50,deposits:[50]}],firstGap:'2026-01'};
  const z=A.compare(plan,[draw(20,0),draw(-20,0)],100,0,25,0);
  near(z.policies[0].held,2.5);near(z.policies[0].gaps[0],5);near(z.policies[0].gaps[1],40);
  near(z.policies[2].gaps[0],20-20/36*.75);
  assert.equal(z.policies[0].joint,0);
});
test('Reallocation follows observed shortfalls without anticipating later returns',()=>{
  const plan={goals:[{name:'A',saved:100,target:110,end:0},{name:'B',saved:0,target:100,end:1}],
    rows:[{one:40,deposits:[10,30]},{one:10,deposits:[0,10]}]};
  const z=A.compare(plan,[draw(20,0)],100,0,0,0);
  near(z.policies[1].goals[0].paid,0);near(z.policies[1].goals[1].paid,50);
  plan.rows[1].one=150;
  assert.throws(()=>A.compare(plan,draws,60,0,0,0));
});
test('Invalid strategies fail and questions use only computed values',()=>{
  for(const v of [[101,0,0,0],[60,6,0,0],[60,0,55,1],[60,0,0,31]])
    assert.throws(()=>A.compare(plans.shared,draws,...v));
  const z=A.compare(plans.shared,draws,60,0,13,5);
  for(const [,q] of guide.topics.adaptive)assert.notEqual(guide.answer('adaptive',z,0,q),guide.fallback);
  assert.equal(guide.answer('adaptive',z,0,'What should I buy?'),guide.fallback);
  assert.match(guide.answer('adaptive',z,0,'tax'),/13%/);
});

const bond=require('../app/bond-quote');
const scenarios=require('../app/history-checks');
const bp={face:100000,price:100,coupon:7,frequency:2,periods:10,fee:150,shift:100};
test('Plain bond par yield, fee drag, principal repayment and PV match',()=>{
  const r=bond(bp);
  near(r.yieldRate,.07);near(r.each,3500);near(r.rows.at(-1)[4],103500);
  near(r.rows.reduce((s,row)=>s+row[5],0),100000);
  assert.ok(r.after<r.yieldRate);
  assert.ok(r.stressed<r.cost);
});
test('Zero coupon and premium bonds allow negative yields and full repricing',()=>{
  const z=bond({...bp,price:110,coupon:0,periods:4,frequency:1,shift:0});
  near(z.yieldRate,(100/110)**.25-1);
  near(z.duration,4);near(z.stressed,110000);
  const up=bond({...bp,shift:1}),down=bond({...bp,shift:-1});
  near((down.stressed-up.stressed)/20,up.modified);
  for(const invalid of [{frequency:3},{price:0},{periods:0},{coupon:NaN},{fee:-1}])
    assert.throws(()=>bond({...bp,...invalid}));
});
test('Stress windows need both endpoints and use highs within the period',()=>{
  const dates=['2019-12','2020-01','2020-02','2020-03'];
  const series=[{name:'Mix',value:[100,120,90,110]}];
  const [row]=scenarios.windows({dates,series});
  near(row[4],10);near(row[5],-25);
  assert.deepEqual(scenarios.windows({dates:dates.slice(1),series}),[]);
});
