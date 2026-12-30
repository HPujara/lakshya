'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {pairPrices,priceCSV}=require('../app/markets');
const funds={one:{start:2020,end:2022,returns:[...Array(12).fill(1),...Array(24).fill(2)]},
  two:{start:2021,end:2023,returns:[...Array(24).fill(-1),...Array(12).fill(4)]}};
test('intersection includes the December anchor and excludes unmatched ends',()=>{
  const z=pairPrices(funds,'one','two');
  assert.equal(z.dates.length,25);
  assert.equal(z.dates[0],'2020-12');
  assert.equal(z.dates.at(-1),'2022-12');
  assert.ok(Math.abs(z.series[0].value.at(-1)-100*1.02**24)<1e-8);
  assert.ok(Math.abs(z.series[1].value.at(-1)-100*.99**24)<1e-8);
  assert.equal(z.correlation,null);
  const csv=priceCSV(z,funds);
  assert.deepEqual(csv.at(-25),['2020-12','','',100,100,0,0]);
  assert.equal(csv.at(-1)[0],'2022-12');
});
test('reject invalid pairs, bad data and unavailable windows',()=>{
  for(const args of [['one','two',2019],['two','one',2022,2021],['one','one'],['one','other'],['one','two',2021,2023]])
    assert.throws(()=>pairPrices(funds,...args));
  assert.throws(()=>pairPrices({...funds,one:{...funds.one,returns:[]}},'one','two'));
});
test('all ETF pairs align, reverse and compound across complete calendar years',()=>{
  require('../data/series');
  const etfs=globalThis.LAKSHYA_DATA.etfs;
  assert.equal(Object.keys(etfs).length,7);
  for(const left of Object.keys(etfs))for(const right of Object.keys(etfs)){
    if(left===right)continue;
    const z=pairPrices(etfs,left,right),reverse=pairPrices(etfs,right,left);
    assert.equal(z.from,Math.max(etfs[left].start,etfs[right].start));
    assert.equal(z.to,2025);
    assert.deepEqual(z.series[0].value,reverse.series[1].value);
    assert.equal(z.correlation,reverse.correlation);
    const last=pairPrices(etfs,left,right,2025,2025);
    assert.equal(last.series[1].a.length,12);
    assert.ok(Math.abs(last.series[1].cagr-z.series[1].annual.at(-1))<1e-8);
  }
});
