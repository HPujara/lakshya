'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/mix-history');
require('../data/series');
const d=globalThis.LAKSHYA_DATA;
function run(config={},data=d){return M.replay(data,{...M.defaults,...config});}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);
test('all 72 combinations conserve cash through trades, charges and annual increases',()=>{
  for(const eq of Object.keys(d.references.indices.labels))
    for(const bond of [...Object.keys(d.benchmarks.labels),'gilt'])
      for(const metal of ['hdfc','bees']){
        const z=run({eq,bond,metal,every:3,step:10});
        assert.equal(z.plan.resets,10);
        near(z.plan.last.paid,100000+12*5000+12*5500+7*6050);
        for(const scenario of [z.plan,z.hold]){
          let last=[0,0,0];
          for(const r of scenario.rows){
            const values=last.map((v,j)=>(v+r.deposit*[.6,.3,.1][j])*(1+r.returns[j]/100));
            near(values.reduce((a,b)=>a+b),r.fee+r.balance);
            near(r.moved*.001,r.fee);
            if(r.reset)near(r.holdings[0],r.balance*.6);
            else r.holdings.forEach((v,j)=>near(v,values[j]));
            last=r.holdings;
          }
        }
      }
});
test('two month hand calculation charges only the amount shifted, excludes terminal trades',()=>{
  const data=structuredClone(d);
  data.references.history.points[0].returns.nifty50=20;
  data.references.history.points[1].returns.nifty50=-10;
  data.benchmarks.debt[0].gov.pct=data.benchmarks.debt[1].gov.pct=0;
  const z=run({to:'2023-07',equity:50,debt:50,initial:100,add:0,cost:100,every:1},data);
  near(z.plan.traded,5);near(z.plan.charges,.05);
  near(z.plan.last.balance,109.95*.95);near(z.hold.last.balance,104);
  near(z.plan.drawdown,-5);near(z.plan.returnPct,z.plan.last.balance-100);
});
test('real contributions are deflated on their respective deposit dates',()=>{
  const z=run({initial:0,add:1000,from:'2025-11',every:12});
  const levels=d.priceIndex.levels;
  near(z.plan.last.realPaid,1000*(1+levels['2025-10']/levels['2025-11']));
  near(z.plan.last.real,z.plan.last.balance*levels['2025-10']/levels['2025-12']);
  assert.deepEqual(z.plan,z.hold);
  assert.equal(z.csv.at(-1).length,z.csv.at(-3).length);
});
test('single asset replay exactly matches unrebalanced growth without recurring money',()=>{
  const z=run({equity:0,debt:0,initial:100,add:0,every:1});
  near(z.plan.last.balance,100*d.benchmarks.gold.at(-1).bees/d.benchmarks.gold.at(-32).bees);
  near(z.plan.charges,0);
  near(z.hold.last.balance,z.plan.last.balance);
});
test('reject stale periods, negative balances, broken pairs and missing CPI',()=>{
  for(const p of [{from:'2023-05'},{initial:-1},{add:NaN},{debt:41},{every:2},{cost:-1},{metal:'silver'},{step:51}])
    assert.throws(()=>run(p));
  const bad=structuredClone(d);
  delete bad.priceIndex.levels['2024-02'];
  assert.throws(()=>run({},bad));
  const dates=structuredClone(d);
  dates.benchmarks.debt[4].date='2023-10-01';
  assert.throws(()=>run({},dates));
});
