'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const simulate=require('../app/recurring');
const p={opened:'2027-01-31',months:60,rate:7,deposit:5000,reserve:0,inflation:5};
test('Monthly dates always use the original anchor, including leap years',()=>{
  const z=simulate(p);
  assert.deepEqual(z.rows[0],['2027-01-31','2027-02-28','2027-03-31','2027-04-30',15000,174.66,0,15174.66,15174.66]);
  assert.equal(z.rows[4][1],'2028-02-29');
  assert.equal(z.maturity,'2032-01-31');
  assert.equal(z.rows.at(-1)[3],z.maturity);
  assert.equal(z.minimum,null);
});
test('Every payment grows from its own date, close to independent unrounded sums',()=>{
  for(const rate of [0,.01,7,25])for(const months of [3,12,60,120]){
    const z=simulate({...p,months,rate});
    let expected=0;
    for(let i=1;i<=months;i++)expected+=5000*(1+rate/400)**(i/3);
    const rounding=.0051*(months/3)*(1+rate/400)**(months/3);
    assert.ok(Math.abs(z.net-expected)<rounding);
    assert.equal(z.net,z.gross);
    assert.equal(z.real,z.net/(1.05**(months/12)));
  }
});
test('The reserve exits at every credit and stops compounding',()=>{
  const z=simulate({...p,reserve:20});
  assert.ok(z.net+z.held<z.gross);
  let prior=0;
  for(const row of z.rows){
    assert.ok(Math.abs(prior+row[4]+row[5]-row[6]-row[7])<1e-6);
    prior=row[7];
  }
  assert.equal(simulate({...p,reserve:100}).net,z.paid);
  assert.equal(simulate({...p,rate:0,reserve:18}).held,0);
  assert.deepEqual(z.csv.at(-1),z.rows.at(-1));
});
test('The smallest whole rupee target payment survives direct re-evaluation',()=>{
  for(const months of [3,24,120])for(const reserve of [0,20.8,100])for(const target of [1,1000,400000,9000000]){
    const req={...p,target,months,reserve};
    const {minimum}=simulate(req);
    assert.ok(simulate({...req,deposit:minimum}).net>=target);
    if(minimum>1)assert.ok(simulate({...req,deposit:minimum-1}).net<target);
  }
  assert.equal(simulate({...p,target:400000}).minimum,5561);
  assert.equal(simulate({...p,target:1e10,months:3}).minimum,null);
  assert.equal(simulate({...p,rate:0,target:600000000}).minimum,1e7);
});
test('Invalid dates, non-quarter terms and non-finite amounts are rejected',()=>{
  for(const change of [{opened:'2025-02-29'},{opened:'2025-1-1'},{months:0},{months:13},{months:123},
    {inflation:-1},{rate:Infinity},{reserve:101},{target:0},{target:NaN},{deposit:1.5},{deposit:0}])
    assert.throws(()=>simulate({...p,...change}));
});
