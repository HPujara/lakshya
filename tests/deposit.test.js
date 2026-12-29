'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {deposit,depositDates,defaults}=require('../app/income');
const base={...defaults.deposit,opened:'2024-02-29',amount:100000,rate:8,term:1,renewals:2,renewRates:[4,6]};
const dates=depositDates(base.opened,1,2);
const take=(q,principal,heldRate=5,penalty=1)=>({date:dates[q-1],principal,heldRate,penalty});
const plan=(...withdrawals)=>deposit({...base,withdrawals});
const close=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-6,Math.abs(b)*1e-11),a+' vs '+b);
test('Calendar dates clip only the affected quarter and recover the original day',()=>{
  assert.deepEqual(depositDates('2023-08-31',1,0),['2023-11-30','2024-02-29','2024-05-31','2024-08-31']);
  assert.equal(depositDates('2024-02-29',4,0).at(-1),'2028-02-29');
  for(const day of ['2023-02-29','2025-2-3','2026-04-31',null,'','2100-01-01'])
    assert.throws(()=>depositDates(day,1,0));
});
test('Different renewal rates affect both gross and net paths from the next quarter',()=>{
  const z=plan();
  assert.deepEqual(z.cycles.map(r=>r.apr),[8,4,6]);
  assert.deepEqual(z.cycles.map(r=>r.date),['2025-02-28','2026-02-28','2027-02-28']);
  close(z.last.balance,100000*1.02**4*1.01**4*1.015**4);
  close(z.last.paid,18000);
  close(z.last.netBalance,[8,4,6].reduce((v,r)=>v*(1+r*.792/400)**4,100000));
  assert.equal(z.access,null);
});
test('Partial closures reprice independent slices from the start of their term',()=>{
  const z=plan(take(3,30000,7,1),take(2,20000)),a=z.access;
  assert.deepEqual(a.events.map(e=>e.date),[dates[1],dates[2]]);
  close(a.paid,20000*1.01**2+30000*1.015**3);
  close(a.balance,50000*1.02**4*1.01**4*1.015**4);
  close(a.presentValue,20000*1.01**2/1.05**.5+30000*1.015**3/1.05**.75+a.balance/1.05**3);
  close(a.adjustment,20000*(1.02**2-1.01**2)+30000*(1.02**3-1.015**3));
  close(a.total+a.difference,z.last.balance);
  assert.equal(a.closed,null);
  const normal=plan();
  close(z.last.netBalance,normal.last.netBalance);
  assert.equal(z.firstExcess,normal.firstExcess);
});
test('At term end the quoted rate applies and only the remaining balance renews',()=>{
  const z=plan(take(4,25000,0,10),take(6,'all',3,1));
  close(z.access.events[0].cash,25000*1.02**4);
  close(z.access.events[1].cash,75000*1.02**4*1.005**2);
  assert.equal(z.access.closed,dates[5]);
  assert.equal(z.access.balance,0);
  for(const r of z.rows.slice(6)){
    close(r.access.total,z.access.paid);assert.equal(r.access.cash,0);assert.equal(r.access.balance,0);
  }
});
test('Interest floors at zero, a zero renewal is honoured, and full closure handles fractions',()=>{
  const p={...base,renewRates:[0,9],withdrawals:[take(1,50000,1,2),take(8,'all')]};
  const z=deposit(p);
  close(z.access.paid,50000+50000*1.02**4);
  assert.equal(z.access.events[0].exitRate,0);
  assert.equal(z.access.closed,dates[7]);
  assert.equal(plan(take(1,100000)).access.closed,dates[0]);
});
test('Invalid terms, overdraws, duplicate dates and requests after closure fail',()=>{
  for(const renewRates of [[4],[0,NaN],[5,21],null,[-1,2],[2,4.001]])assert.throws(()=>deposit({...base,renewRates}));
  for(const events of [[take(1,0)],[take(1,1.5)],[take(1,100001)],[take(2,80000),take(3,20001)],
    [take(1,100),take(1,200)],[take(1,'all'),take(4,1)],[take(12,50)],[take(1,100,-1)],
    [take(1,100,2,-1)],[{date:'2025-03-17',principal:1}],[null]])assert.throws(()=>plan(...events));
});
test('Independent quarterly cash ledger reconciles every balance across 120 schedules',()=>{
  // Accrue interest on the outstanding deposit then take out the contracted value
  // of each slice. Independently accrue cash due at the reduced rate.
  for(let i=0;i<120;i++){
    const withdrawal1=take(1+i%3,1000+i*80,5,i%4);
    const withdrawal2=take(4,15000);
    const withdrawal3=take(5+i%3,i%2?20000:'all',2+i%6,.5);
    const actions=[withdrawal1,withdrawal2,withdrawal3];
    const z=plan(...actions);
    let book=100000,cash=0,previous=100000;
    for(let j=0;j<12;j++){
      const apr=[8,4,6][Math.floor(j/4)];
      book+=book*apr/400;
      const event=actions.find(e=>e.date===dates[j]);
      if(event){
        const part=event.principal==='all'?previous:event.principal;
        let contracted=part,due=part;
        for(let k=0;k<=j%4;k++){
          contracted+=contracted*apr/400;
          due+=due*(j===3?apr:event.heldRate-event.penalty)/400;
        }
        cash+=due;book-=contracted;previous-=part;
      }
      if(j%4===3)previous=book;
      close(z.rows[j].access.balance,book);
      close(z.rows[j].access.paid,cash);
      close(z.rows[j].access.total,book+cash);
    }
  }
});
