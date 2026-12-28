'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {priceHistory,classify,estimate,redeem}=require('../app/costs.js');
test('Published December rates reproduce the cumulative change and geometric mean',()=>{
  const {rows,factor,annual}=priceHistory();
  assert.equal(rows.length,10);
  assert.equal(rows[0].year,2016);
  assert.ok(rows.every((r,i)=>r.year===i+2016&&r.source.startsWith('https://')&&r.released.startsWith((2017+i)+'-01-')));
  assert.equal(Math.round(100000*factor),157026);
  assert.equal(annual.toFixed(2),'4.62');
  assert.equal(priceHistory(2024).factor,1.0133);
});
test('Only data published by the requested date enter CPI calculations',()=>{
  assert.deepEqual(priceHistory(2015,'2017-01-11'),{rows:[],factor:1,annual:null});
  assert.equal(priceHistory(2015,'2026-01-11').rows.length,9);
  assert.equal(priceHistory(2015,'2026-01-12').rows.length,10);
  for(const year of [2014,2025,2021.1])assert.throws(()=>priceHistory(year));
  assert.throws(()=>priceHistory(2015,'2026-02-30'));
});
test('Holding period must exceed the anniversary',()=>{
  assert.equal(classify('2025-04-01','2026-04-01'),'short');
  assert.equal(classify('2025-04-01','2026-04-02'),'long');
  assert.equal(classify('2018-02-01','2027-03-31'),'long');
  assert.equal(classify('2026-04-01','2026-04-01'),'short');
});
test('Unsupported purchases, sales and malformed dates fail closed',()=>{
  for(const bought of ['2018-01-31','2026-04-02','2025-02-29','2025-1-01',''])assert.throws(()=>classify(bought,'2026-04-01'));
  for(const sold of ['2026-03-31','2027-04-01','2026-06-31'])assert.throws(()=>classify('2024-01-01',sold));
});
test('Sale of two purchases reconciles proceeds, gains, cess and net',()=>{
  const sale=redeem([{bought:'2023-04-10',amount:300000,nav:90},{bought:'2026-04-10',amount:100000,nav:125}],'2026-12-28',150);
  assert.deepEqual(sale.rows.map(r=>r.period),['long','short']);
  assert.deepEqual([sale.cost,sale.proceeds,sale.long,sale.short],[400000,620000,200000,20000]);
  assert.deepEqual([sale.shortTax,sale.longTax,sale.cess,sale.tax,sale.net],[4000,9375,535,13910,606090]);
});
test('Short losses can reduce long gains before relief, long losses leave short gains intact',()=>{
  assert.equal(estimate(-50000,175000).tax,0);
  assert.equal(estimate(-50000,185000).tax,1300);
  assert.equal(estimate(10000,-20000).tax,2080);
  assert.equal(estimate(-1,-1).tax,0);
});
test('Available threshold is applied once to aggregated long gains',()=>{
  assert.equal(estimate(0,125000,25000).tax,3250);
  assert.equal(estimate(0,125000,125000).tax,16250);
  const lot={bought:'2022-09-09',amount:100000,nav:10};
  assert.equal(redeem([lot,lot],'2026-12-28',20).tax,9750);
});
test('Invalid threshold, amount and unit prices cannot produce sale results',()=>{
  for(const used of [-1,125001,NaN])assert.throws(()=>estimate(1,1,used));
  const lot={bought:'2024-04-04',amount:10000,nav:30};
  const sell=(lots,nav=20)=>redeem(lots,'2026-12-28',nav);
  assert.throws(()=>sell([]));
  for(const bad of [0,-3,Infinity,NaN]){
    assert.throws(()=>sell([lot],bad));
    assert.throws(()=>sell([{...lot,amount:bad}]));
    assert.throws(()=>sell([{...lot,nav:bad}]));
  }
});