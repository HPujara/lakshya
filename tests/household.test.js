'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../app/household'),L=require('../app/engine'),I=require('../app/income');
const p={...L.defaults,years:3},second={target:200000,years:2,saved:10000},split=7000;
const schedule=L.familySchedule(p,second,split);
const h=H.defaults;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
test('Every month reconciles cash, loan, goal transfers and the two deadlines',()=>{
  const z=H.ledger({...h,months:24},schedule);
  let loan=h.loan,cash=h.cash;
  for(const r of z.rows){
    close(r.opening,cash);close(r.interest,loan*.09/12);
    loan+=r.interest-r.payment;cash+=r.salary+r.transfer-r.paidLiving-r.paidEMI-r.catchUp-r.one-r.two;
    close(cash,r.cash);close(loan,r.loan);
    assert.ok(r.one+r.two<=r.requested+.001);
  }
  close(z.loan,0);close(z.rows[24].two,0);close(z.rows[24].payment,0);
  close(z.rows[12].living,48000*1.06);
});
test('Reserve protects cash and pay interruption exposes missed bills without inventing income',()=>{
  const z=H.ledger({...h,loan:0,cash:50000,loss:1,off:2},schedule);
  assert.equal(z.rows[0].one,0);assert.equal(z.rows[0].cash,2000);
  assert.equal(z.rows[1].gap,46000);assert.equal(z.firstGap,'2027-02');
  assert.equal(z.rows[2].cash,37000);assert.equal(z.rows[2].two,0);
});
test('FD transfers are made exactly once and a closed deposit never pays again',()=>{
  const fd={...I.defaults.deposit,opened:'2027-01-31',term:1,renewals:0,withdrawals:[
    {date:'2027-04-30',principal:100000,heldRate:5,penalty:1}]};
  const z=I.deposit(fd),a=H.ledger(h,schedule,z);
  close(a.receipts,z.access.total);close(a.rows[3].transfer,101000);close(a.rows[12].transfer,z.access.balance);
  const closed=I.deposit({...fd,withdrawals:[{...fd.withdrawals[0],principal:'all'}]});
  close(H.ledger(h,schedule,closed).receipts,404000);
  close(H.ledger({...h,start:'2027-05'},schedule,z).receipts,z.access.balance);
  assert.throws(()=>H.ledger({...h,start:'2027-05'},schedule,closed));
  assert.throws(()=>H.ledger({...h,start:'2026-05'},schedule,z));
});
test('Affordable deposits reproduce joint path hits including delay, pause and expense',()=>{
  const draws=Array.from({length:61},(_,i)=>Array.from({length:3},()=>Array(12).fill((i-25)/10)));
  for(const q of [p,{...p,delay:1,stop:3,shockYear:2,expense:60000,crash:15}]){
    const expected=L.family(q,second,draws,split);
    const actual=H.assess({...h,pay:300000},q,second,split,draws);
    assert.equal(actual.both,expected.both);assert.equal(actual.missed,0);
    assert.equal(H.assess({...h,pay:0,cash:0},q,second,split,draws).both,0);
  }
});
test('Variable payments earn returns only after arrival and pauses are not applied twice',()=>{
  const q={...p,years:1,saved:0,step:10,delay:1,stop:1,shockYear:1,equity:100,fee:0};
  const payments=[100,...Array(10).fill(0),90];
  close(L.run(q,[[Array(12).fill(1)]],false,null,1,{payments}).median,100*1.01**11+90);
  assert.throws(()=>L.run(q,[[0]],false,null,1,{payments:[1]}));
});
test('Invalid horizons and budgets fail. Zero-rate loans amortise on time',()=>{
  close(H.ledger({...h,apr:0},schedule).emi,h.loan/h.months);
  for(const x of [{start:'2027-13'},{loss:0,off:1},{people:.1},{months:0},{cash:-1}])
    assert.throws(()=>H.ledger({...h,...x},schedule));
});


test('A missed instalment is not forgiven and catching up never duplicates the original gap',()=>{
  const q={...h,cash:0,off:1,loss:1,apr:0,loan:120000,months:12};
  const z=H.ledger(q,schedule),[a,b]=z.rows;
  assert.equal(a.arrears,10000);assert.equal(a.gap,58000);
  assert.equal(a.paidEMI,0);assert.equal(b.catchUp,10000);
  assert.equal(b.cash,17000);assert.equal(b.arrears,0);
  assert.equal(z.unpaid,58000);
  for(const r of z.rows)close(r.opening+r.salary+r.transfer,r.cash+r.paidLiving+r.paidEMI+r.catchUp+r.one+r.two);
});
test('The minimum extra opening buffer covers every payment and reserve down to one rupee',()=>{
  const q={...h,cash:0,off:5,loss:7};
  const {extra}=H.ledger(q,schedule);
  const fits=x=>H.ledger({...q,cash:x},schedule).rows.every(r=>r.cash+1e-6>=r.floor&&r.gap===0&&r.one+r.two+1e-6>=r.requested);
  assert.ok(fits(extra));assert.ok(!fits(extra-1));
});
test('One loan in either slot has equivalent payments, balances and reserves',()=>{
  const a=H.ledger(h,schedule);
  const b=H.ledger({...h,loan:0,loans:[{loan:h.loan,months:h.months,apr:h.apr}]},schedule);
  assert.deepEqual(a.rows,b.rows);
  close(b.emi,h.loan*(.09/12)/(1-(1+.09/12)**-60));
  assert.equal(b.loans[1].lastDate,'2031-12');
});
test('Changing rates amortize only the scheduled balance over the remaining months',()=>{
  const z=H.ledger({...h,loan:1200,apr:0,months:2,loans:[
    {loan:2400,months:4,apr:0,reset:3,next:12}]},schedule);
  close(z.rows[0].payment,1200);close(z.rows[1].loan,1200);
  close(z.rows[2].payment,1200*.01/(1-1.01**-2));
  close(z.rows[2].interest,12);close(z.rows[3].loan,0);
  close(z.rows[4].payment,0);
  for(const r of z.rows)close(r.floor,h.reserve*(r.payment+r.living));
});
test('Current dues take priority and missed payments stay separate from principal',()=>{
  const plan={...h,pay:0,cash:150,loan:200,months:2,apr:0,spend:0,people:0,reserve:0,loans:[
    {loan:200,months:2,apr:0}]};
  const z=H.ledger(plan,schedule,null,[{},{salary:180},{salary:35}]);
  close(z.rows[0].arrears,50);close(z.rows[1].arrears,70);
  close(z.rows[2].catchUp,35);close(z.rows[2].loan,0);
  close(z.loans[0].paid,200);close(z.loans[1].paid,165);close(z.loans[1].arrears,35);
  close(z.arrears,35);
});
test('Incomplete rate resets and unsupported loan counts stop the cash ledger',()=>{
  const l={loan:100,apr:0,months:3};
  for(const loans of [null,Array(6).fill(l),[{...l,reset:1,next:8}],[{...l,reset:4,next:8}],
    [{...l,reset:2}],[{...l,loan:-1}],[{...l,apr:NaN}],[{...l,months:1.1}]]){
    assert.throws(()=>H.ledger({...h,loans},schedule));
  }
});
