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

const day='2026-12-28';
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
const lot=(bought,amount,nav)=>({bought,amount,nav});
const earlier=lot('2023-03-31',100000,100),later=lot('2023-04-01',200000,100);
test('Specified debt cutoff overrides holding duration and receives no equity relief',()=>{
  const z=redeem([later,earlier],day,120,0,{fund:'debt',rate:30});
  assert.deepEqual(z.rows.map(r=>r.period),['long','short']);
  assert.deepEqual([z.longTax,z.shortTax,z.relief,z.cess,z.tax,z.net],[2500,12000,0,580,15080,344920]);
  assert.equal(classify('2023-04-01',day,'equity'),'long');
  assert.equal(classify('2023-04-01',day,'gold'),'long');
});
test('FIFO sorts without changing inputs, splits basis and keeps same-day order',()=>{
  const inputs=[lot(day,5000,50),earlier,lot(day,20000,200)];
  const z=redeem(inputs,day,125,0,{mode:'gross',target:131250});
  assert.equal(inputs[0].bought,day);
  assert.deepEqual(z.rows.map(r=>[r.lot,r.taken,r.basis,r.remaining]),[[2,1000,100000,0],[1,50,2500,50],[3,0,0,100]]);
  assert.deepEqual([z.remainingValue,z.remainingCost,z.short,z.long,z.net],[18750,22500,3750,25000,130470]);
});
test('Net cash sale finds the first sufficient gross paisa after crossing lots and relief',()=>{
  const lots=[lot('2024-01-02',200000,50),lot(day,80000,80)];
  const z=redeem(lots,day,100,0,{mode:'net',target:438170});
  close(z.proceeds,450000);close(z.tax,11830);close(z.net,438170);
  close(z.remainingCost,40000);close(z.remainingUnits,500);
  assert.ok(redeem(lots,day,100,0,{mode:'gross',target:449999.99}).net<438170);
});
test('Short-term losses on new units offset long gains in a partial sale',()=>{
  const z=redeem([earlier,lot(day,200000,200)],day,150,125000,{mode:'gross',target:210000});
  assert.deepEqual([z.offset,z.taxableLong,z.tax,z.net],[20000,30000,3900,206100]);
});
test('Listed gold trades whole units, uses a strict anniversary and no relief',()=>{
  const lots=[lot('2025-12-27',100,10),lot('2025-12-28',200,20)];
  const sell=(mode,target)=>redeem(lots,day,30,0,{fund:'gold',rate:20,mode,target});
  const z=sell('gross',365);
  assert.deepEqual([z.long,z.short,z.unitsSold,z.relief,z.remainingUnits],[200,20,12,0,8]);
  close(z.net,329.84);
  assert.equal(sell('net',329.84).unitsSold,12);
  assert.equal(sell('net',329.85).unitsSold,13);
  assert.throws(()=>sell('gross',29.99));
  assert.throws(()=>redeem([lot(day,101,10)],day,30,0,{fund:'gold',rate:20}),/whole units/);
});
test('Cash targets reconcile proceeds, unsold units and cost across mixed gains and losses',()=>{
  const lots=[earlier,later,lot('2025-01-04',100000,200),lot(day,100000,80)];
  for(const fund of ['equity','debt','gold']){
    const opts={fund,rate:25};
    const full=redeem(lots,day,155,0,opts);
    for(let i=1;i<=40;i++){
      const target=Math.floor(full.net*i/40*100)/100;
      const z=redeem(lots,day,155,0,{...opts,mode:'net',target});
      assert.ok(z.net>=target-1e-7);
      close(z.net+z.tax+z.remainingValue,full.proceeds);
      close(z.cost+z.remainingCost,full.cost);
      close(z.unitsSold+z.remainingUnits,full.unitsSold);
      const prev=z.proceeds-(fund==='gold'?155:.01);
      const prevSale=redeem(lots,day,155,0,{...opts,mode:'gross',target:Math.round(prev*100)/100});
      assert.ok(prevSale.net<target);
    }
  }
});
test('Invalid products, targets, marginal rates and outsize sales fail closed',()=>{
  for(const target of [0,NaN,1.001,Infinity,200000,-1]){
    for(const mode of ['gross','net'])assert.throws(()=>redeem([earlier],day,130,0,{mode,target}));
  }
  for(const rate of [-1,NaN,31,Infinity,undefined])assert.throws(()=>redeem([earlier],day,100,0,{fund:'debt',rate}));
  assert.throws(()=>redeem([earlier],day,130,1,{fund:'gold',rate:0}));
  assert.throws(()=>redeem([earlier],day,130,0,{fund:'other'}));
  assert.throws(()=>redeem([earlier],day,130,0,{mode:'other'}));
  assert.throws(()=>redeem([earlier],day,1e18));
});