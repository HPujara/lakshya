'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/scheme-history');
test('check full-year sums by hand and interest only in March',()=>{
  const a=M.savings('ppf',2020,2020,1000);
  assert.equal(a.early,12462 /* 461.50 rounds up */);
  assert.equal(a.late,12391 /* 390.50 rounds up */);
  assert.ok(a.rows.slice(0,-1).every(r=>!r.first&&!r.second));
  const b=M.savings('ssy',2023,2023,10000);
  assert.equal(b.early,125255);
  assert.equal(b.late,124450);
});
test('all eligible years keep actual rate boundaries and prior credits',()=>{
  for(const k of ['ppf','ssy'])for(let from=2016;from<=2025;from++)for(let to=from;to<=2025;to++){
    const z=M.savings(k,from,to,12500);
    assert.equal(z.paid,150000*(to-from+1));
    assert.equal(z.csv.length,2+z.rows.length);
    for(const [i,r] of z.rows.entries()){
      assert.equal(r.e,(i?z.rows[i-1].early:0)+12500);
      assert.equal(r.l,i?z.rows[i-1].late:0);
      if(i%12!==11)assert.equal(r.first+r.second,0);
      if(r.month==='2019-07')assert.equal(r.rate,k==='ppf'?7.9:8.4);
    }
    assert.ok(z.early>z.late);
  }
});
test('capped payroll shares, EPS membership and age boundaries',()=>{
  const a=M.payroll(15000,57,'new');
  assert.deepEqual([a.employee,a.employer,a.eps,a.total],[1800,550,1250,2350]);
  assert.ok(M.payroll(15001,57,'new').review);
  assert.equal(M.payroll(15000,58,'new').employer,1800);
  assert.equal(M.payroll(77000,20,'epf').eps,0);
  for(let wage=1;wage<20000;wage++){
    const p=M.payroll(wage,28,'eps');
    assert.equal(p.employee,p.employer+p.eps);
    assert.ok(p.eps<=1250&&p.employer>=0);
  }
});
test('invalid dates, salary and contribution levels are rejected',()=>{
  for(const args of [['other',2016,2025,500],['ppf',2020,2019,500],['ssy',2016,2026,500],
    ['ppf',2016,2025,500.5],['ppf',2016,2025,12550]])assert.throws(()=>M.savings(...args));
  for(const args of [[0,25,'eps'],[15000,17,'eps'],[10000,50,'unknown']])assert.throws(()=>M.payroll(...args));
});
