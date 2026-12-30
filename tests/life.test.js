'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../app/household'),Life=require('../app/life'),L=require('../app/engine'),I=require('../app/income');
require('../data/series');
const data=globalThis.LAKSHYA_DATA,p=L.defaults,h=H.defaults;
const c={...Life.defaults,sweep:true},q={target:500000,saved:100000,years:8},first=9100;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
const run=(options={},house={},plan={},fd=null)=>Life.compare(data,{...c,...options},{...h,...house},{...p,...plan},q,first,fd,120);
test('No changes give exactly matched path outcomes and immutable original plans',()=>{
  const state=JSON.stringify([p,h,q,c]);
  const z=run({earlier:0,longer:0,boost:0});
  assert.deepEqual(z.base,z.change);assert.equal(z.lost+z.gained,0);
  assert.equal(JSON.stringify([p,h,q,c]),state);
  const other=run({medical:100000,medicalYear:30,down:500000,boost:12000});
  assert.deepEqual(z.base,other.base);
  close((other.change.complete-other.base.complete)*120,other.gained-other.lost);
});
test('Household ledger reconciles every cash flow including overlapping pay pauses and home payments',()=>{
  const z=run({lost:1,duration:4,homeYear:1,down:50000,mortgage:6250,term:23,medical:90000,medicalYear:12},
    {loss:3,off:3}).change;
  assert.equal(z.ledger.rows.filter(r=>r.salary===0).length,5);
  const rows=z.ledger.rows.concat(z.later);
  close(rows.reduce((s,r)=>s+r.home,0),50000+6250*23*12);
  close(rows.reduce((s,r)=>s+r.medical,0),90000);
  for(const r of z.ledger.rows){
    close(r.opening+r.salary+r.transfer,r.cash+r.one+r.two+r.paidEMI+r.catchUp+r.paidLiving+r.retirement);
    if(r.retirement>0)assert.ok(r.cash>=r.floor-1e-6);
  }
  assert.ok(z.ledger.unpaid>0);assert.equal(z.complete,0);
});
test('Early retirement switches precisely on the anniversary and leaves the reserve untouched',()=>{
  const {change:z}=run({medicalYear:23,medical:300000,priceYear:4,inflation:2});
  assert.equal(z.work,22);assert.equal(z.later.length,38*12);
  assert.equal(z.later[0].age,57);assert.equal(z.later[0].medical,300000);
  close(z.later[0].regular,c.spend*1.06**3*1.08**19);
  close(z.bills[0],z.later[0].regular+300000);
  close(z.sweep,Math.max(0,z.ledger.cash-z.ledger.rows.at(-1).floor));
  const separate=run({sweep:false}).change;
  close(separate.opening+z.sweep,z.opening);
});
test('Monthly back-of-envelope accumulation matches all retirement openings and joint funding on flat paths',()=>{
  const flat=structuredClone(data);
  flat.monthly=flat.monthly.map(y=>y.map(()=>0));flat.gilt.months=flat.gilt.months.map(y=>y.map(()=>0));
  const plan={...p,fixed:0,fee:0,years:28,defensive:'gilt'};
  const {change:z}=Life.compare(flat,c,h,plan,q,first,null,12);
  close(z.opening,c.opening+z.saved+z.sweep);
  close(z.final,Math.max(0,z.opening-z.bills.reduce((a,b)=>a+b,0)));
  const firstFund=p.saved+z.ledger.rows.reduce((s,r)=>s+r.one,0);
  assert.equal(z.one,Number(firstFund>=p.target*L.scale(p,28)));
  assert.equal(z.ledger.rows.length,z.work*12);
});
test('Salary changes alter permitted contributions without creating a second income source',()=>{
  const z=run({boost:1e6,raise:-5}).change;
  close(z.ledger.rows.at(-1).salary,h.pay);
  const max=h.cash+z.ledger.rows.reduce((s,r)=>s+r.salary,0);
  assert.ok(z.saved<max);
  assert.ok(z.ledger.rows.some(r=>r.retirement===0));
});
test('Additional bills cannot improve outcomes and defaults link the existing deposit once',()=>{
  const fd=I.deposit({...I.defaults.deposit,opened:'2026-12-29'});
  const z=run({earlier:0,longer:0,boost:0,medical:1e7,medicalYear:27},{},{},fd);
  close(z.base.ledger.receipts,fd.last.balance);
  close(z.change.ledger.receipts,fd.last.balance);
  assert.equal(z.gained,0);assert.ok(z.change.coverage<=z.base.coverage);
  assert.throws(()=>run({retire:39,earlier:0,end:65,longer:0},{},{},fd),/linked deposit/);
});
test('Calendar-aligned shocks, pauses and 80-year paths remain deterministic',()=>{
  const paths=Life.paths(data,{...p,crash:30,flat:1},10);
  assert.equal(paths[0].length,80);
  for(const years of paths){
    assert.deepEqual(years[0].equity,Array(12).fill(0));
    assert.equal(years[10].equity[0],-30);
  }
  const z=run({},{},{stop:4,shockYear:2,delay:1,expense:1000});
  assert.ok(z.base.ledger.rows.slice(0,16).every(r=>r.one+r.two===0));
  assert.ok(z.change.ledger.rows[16].one>0);
});
test('Unsupported overlaps and invalid retirement schedules are rejected',()=>{
  for(const change of [{retire:35},{earlier:15},{duration:4,lost:0},{duration:10,lost:260},
    {inflation:-8},{raise:21},{medical:5,medicalYear:70},{homeYear:30,down:100},{mortgage:1,homeYear:22,term:40}])
    assert.throws(()=>run(change));
  const exact=run({mortgage:1,homeYear:21,term:40}).change;
  assert.equal(exact.later.at(-1).home,1);
  assert.throws(()=>I.run(I.defaults.retire,[[]],null,{bills:[1],trace:false}));
});

test('Additional EMI resets continue across the retirement boundary and stop on time',()=>{
  const z=run({},{loan:0,loans:[{loan:302000,months:302,apr:0,reset:301,next:12}]}).base;
  close(z.ledger.rows.at(-1).payment,1000);
  close(z.later[0].loan,2000*.01/(1-1.01**-2));
  close(z.later[1].loan,z.later[0].loan);close(z.later[2].loan,0);
});
