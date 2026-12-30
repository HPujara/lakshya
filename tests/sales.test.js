'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/costs');
const sale=(sold,units,price)=>({sold,units,price});
const lots=[{bought:'2022-01-01',amount:200000,nav:100},{bought:'2026-07-01',amount:150000,nav:150}];
const first=sale('2026-06-01',1000,200),second=sale('2026-08-01',1200,200);
test('FIFO survives partial redemptions and uses the annual threshold once',()=>{
  const z=C.ledger(lots,[first,second],'equity');
  assert.deepEqual(z.matches.map(r=>[r.lot,r.taken]),[[1,1000],[1,1000],[2,200]]);
  assert.equal(z.remaining,800);
  assert.equal(z.totals.relief,125000);assert.equal(z.totals.long,200000);assert.equal(z.totals.short,10000);
  assert.equal(z.totals.tax,11830);
  assert.equal(z.net,428170);
  assert.equal(z.rows.reduce((s,r)=>s+r.net,0),z.net);
  assert.equal(z.csv.at(-1).at(-1),z.net);
});
test('subsequent short loss releases reserve and long loss stays separate',()=>{
  const z=C.ledger(lots,[first,second,sale('2026-09-01',800,50)],'equity');
  assert.equal(z.totals.offset,70000);assert.equal(z.totals.tax,650);
  assert.equal(z.rows[2].reserve,-11180);
  const b=C.ledger(lots,[sale('2026-08-01',2000,50),sale('2026-08-01',1000,200)],'equity');
  assert.equal(b.longLoss,100000);assert.equal(b.totals.tax,10400);
});
test('same prices and dates match a single sale on all supported products',()=>{
  for(const k of ['equity','debt','gold']){
    const date='2027-03-31';
    const z=C.ledger(lots,[sale(date,20,217),sale(date,2980,217)],k,0,30);
    const one=C.redeem(lots,date,217,0,{fund:k,rate:30});
    assert.equal(z.totals.tax,one.tax);assert.equal(z.net,one.net);assert.equal(z.remaining,0);
  }
});
test('same lot can change holding period after its anniversary',()=>{
  const z=C.ledger([{bought:'2025-10-05',nav:10,amount:20}],
    [sale('2026-10-05',1,20),sale('2026-10-06',1,30)],'equity');
  assert.deepEqual(z.matches.map(x=>x.term),['short','long']);
});
test('future purchases, reordered dates, exhausted holdings and fractional gold fail',()=>{
  for(const sales of [[{...first,units:2001}],[second,first],[first,second,second],[],[{...first,units:0}],
    [{...first,sold:'2027-04-01'}],Array(37).fill(first)])assert.throws(()=>C.ledger(lots,sales,'equity'));
  assert.throws(()=>C.ledger(lots,[{...first,units:.5}],'gold',0,20));
});
