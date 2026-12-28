'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../app/engine');
const age=require('../app/projection');
const R=require('../research/goal_validation');
require('../data/series');
require('../data/validation');
const data=globalThis.LAKSHYA_DATA;
const p={...L.defaults,defensive:'gilt'};
const years=L.history(data,p);
function close(a,b){
  assert.ok(Math.abs(a-b)<Math.max(1e-6,Math.abs(b)*1e-11),a+' vs '+b);
}
test('paired sampling preserves month alignment and common allocation comparisons',()=>{
  assert.equal(years.length,18);
  assert.equal(years[0].equity,data.monthly[2]);
  assert.equal(years[0].gilt,data.gilt.months[0]);
  const d=L.sample(years,p);
  const q={...p,equity:100};
  assert.equal(L.run(q,d).median,L.run({...q,defensive:'fixed'},d).median);
  assert.equal(L.run(p,d).hits,2305);
  assert.equal(L.run({...p,defensive:'fixed'},d).hits,1919);
  assert.throws(()=>L.sample(data.monthly,p));
  assert.throws(()=>L.run(p,[data.monthly]));
  assert.throws(()=>L.history({...data,gilt:{start:2008,months:[]}},p));
});
test('gilt balances follow NAV even when equity is stressed or flat',()=>{
  const q={...p,target:12000,saved:10000,sip:0,years:1,fee:0,equity:0,flat:1,crash:40};
  const z=L.run(q,[[years[0]],[years[1]]]);
  const a=years.slice(0,2).map(v=>v.gilt.reduce((x,y)=>x*(1+y/100),10000));
  close(z.median,(a[0]+a[1])/2);
  assert.ok(z.low<z.high);
  const replay=L.replay({...q,years:18},years,2008);
  close(replay[0].amount,10000*66.3995/18.2465);
});
test('100 monthly ledgers match a tapered gilt portfolio with a late shock',()=>{
  const q={...p,glide:true,expense:120000,stop:4,shockYear:3,crash:40};
  for(const row of L.sample(years,q,100)){
    const z=L.run(q,[row],true);
    let balance=q.saved;
    for(let y=1;y<=12;y++){
      const w=y<=7?.6:.6-.08*(y-7);
      for(let m=0;m<12;m++){
        const er=y===11?(m===0?-40:0):row[y-1].equity[m];
        balance*=(1+(w*er+(1-w)*row[y-1].gilt[m])/100)*.995**(1/12);
        if(y!==3||m>=4)balance+=13000*1.05**(y-1);
      }
      if(y===3)balance=Math.max(0,balance-120000);
      close(z.bands[y].mid,balance);
    }
  }
});
test('minimum contribution covers requested paths with one rupee precision',()=>{
  const draws=L.sample(years,p);
  const sip=L.run(p,draws).required;
  assert.equal(sip,15432);
  assert.ok(L.run({...p,sip},draws).share>=.85);
  assert.ok(L.run({...p,sip:sip-1},draws).share<.85);
});
test('age projection treats gilt as its own account and spends fixed savings first',()=>{
  const q={...age.defaults,end:26,eq:0,gold:0,cash:1000,giltStart:100000,gilt:500,
    expense:15000,fixed:0,step:0,fee:0};
  const d=age.paths(data,q,1);d.sample[0][0]=0;
  const z=age.run(q,d);
  const expected=years[0].gilt.reduce((v,r)=>v*(1+r/100)+500,100000)-3000;
  close(z.mid,expected);close(z.assets[2].mid,expected);
  assert.equal(z.paid,118000);assert.equal(z.assets[3].mid,0);
  assert.equal(z.missed,0);
});
test('validation uses only earlier observations and detects changing test outcomes',()=>{
  const altered=years.map((r,i)=>i>=12?{equity:Array(12).fill(-20),gilt:Array(12).fill(0)}:r);
  const a=R.evaluate(years,2008,100),b=R.evaluate(altered,2008,100);
  assert.equal(a.length,24);
  for(const [i,x] of a.entries()){
    assert.ok(x.trainedThrough<x.start);
    if(x.start<=2020){
      for(const k of ['predicted','baseline','low','mid','high'])assert.equal(x[k],b[i][k]);
    }
    if(x.end<2020)assert.deepEqual(x,b[i]);
    if(x.start===2020)assert.notEqual(x.realised,b[i].realised);
  }
});
test('packaged validation is current and overlap counts are explicit',()=>{
  const v=globalThis.GOAL_VALIDATION;
  assert.equal(v.equityHash,data.sha256);assert.equal(v.giltHash,data.gilt.hash);
  const rows=R.evaluate(years,2008);
  assert.deepEqual(v.rows,rows);
  assert.deepEqual(v.summary,R.summary(rows));
  assert.deepEqual(v.summary.map(x=>x.nonOverlapping),[10,3,2]);
  assert.deepEqual(v.summary.map(x=>x.n),[10,8,6]);
});