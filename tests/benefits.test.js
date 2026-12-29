'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {withdrawal,deductions}=require('../app/benefits');
const nps={date:'2026-04-01',kind:'nps',balance:2000000,rate:20};
const employee={sector:'private',salary:1000000,other:120000,own:90000,employer:140000};
test('NPS tax applies to cash above the exemption and excludes annuity purchase',()=>{
  assert.deepEqual(withdrawal(nps),{cash:1600000,annuity:400000,exempt:1200000,taxable:400000,
    baseTax:80000,cess:3200,tax:83200,net:1516800});
});
test('NPS settlement reconciles at each normal exit threshold',()=>{
  for(const balance of [1,799999,800000,800001,1199999,1200000,1200001,1000000000]){
    const z=withdrawal({...nps,balance,rate:30});
    assert.equal(z.cash,balance<=800000?balance:.8*balance);
    assert.equal(z.exempt,.6*balance);
    assert.ok(Math.abs(z.tax-(z.cash-z.exempt)*.312)<1e-6);
    assert.ok(Math.abs(balance-z.net-z.tax-z.annuity)<1e-6);
  }
});
test('Qualifying PPF maturity and recognised EPF settlements preserve the full balance',()=>{
  for(const kind of ['ppf','epf']){
    const z=withdrawal({date:'2027-03-31',kind,balance:1234567,service:5});
    assert.equal(z.net,1234567);assert.equal(z.exempt,z.net);assert.equal(z.tax,0);
  }
  for(const service of [4,0,5.2,NaN,undefined])assert.throws(()=>withdrawal({...nps,kind:'epf',service}),/continuous service/);
});
test('Unsupported exit dates, payment sizes and accounts produce no amounts',()=>{
  for(const date of ['2026-03-31','2027-04-01','2027-02-29','2026-13-01',null])assert.throws(()=>withdrawal({...nps,date}));
  for(const balance of [0,-1,NaN,10.5,1e10])assert.throws(()=>withdrawal({...nps,balance}));
  assert.throws(()=>withdrawal({...nps,kind:'tier2'}));
  assert.throws(()=>withdrawal({...nps,rate:31}));
});
test('Employee NPS money only uses one allowance per rupee',()=>{
  assert.deepEqual(deductions(employee),{sharedOther:120000,sharedNps:30000,extra:50000,oldEmployer:100000,
    newEmployer:140000,oldTotal:300000,newTotal:140000,oldUnused:0,oldUnclaimed:10000});
  for(const own of [0,1,49999,50000,50001,150000,200000]){
    const z=deductions({...employee,own,other:0,employer:0});
    assert.equal(z.extra+z.sharedNps+z.oldUnclaimed,own);
    assert.equal(z.oldTotal,Math.min(own,150000));assert.equal(z.newTotal,0);
  }
});
test('Contribution limits vary by sector, salary and use of shared allowance',()=>{
  const p={...employee,sector:'government',other:180000};
  const z=deductions(p);
  assert.equal(z.oldTotal,340000);assert.equal(z.newTotal,140000);
  assert.equal(z.sharedNps,0);assert.equal(z.oldUnclaimed,40000);
  assert.equal(deductions({...employee,other:0,salary:250000}).sharedNps,25000);
  assert.equal(deductions({...employee,employer:100}).newEmployer,100);
  assert.throws(()=>deductions({...employee,sector:'self'}));
  for(const k of ['other','salary','employer','own'])assert.throws(()=>deductions({...employee,[k]:-1}));
});
