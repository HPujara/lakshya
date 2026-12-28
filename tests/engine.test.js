'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../app/engine');
require('../data/series');
const data=globalThis.LAKSHYA_DATA.monthly;
const base={...L.defaults,target:12000,saved:0,sip:1000,years:1,step:0,inflation:0,fee:0,equity:100};
const run=(changes,row=[0])=>L.run({...base,...changes},[row],true);
const close=(x,y)=>assert.ok(Math.abs(x-y)<Math.max(1e-5,Math.abs(y)*1e-10),x+' vs '+y);
test('zero-growth exact boundary and insufficient by one rupee',()=>{
  assert.equal(run({}).hits,1);
  assert.equal(run({target:12001}).hits,0);
  assert.equal(run({target:12001}).required,1001);
  assert.equal(run({saved:12000}).required,0);
});
test('end-month deposits and annual step-up',()=>{
  assert.equal(run({years:2,step:10},[0,0]).median,25200);
  close(run({},[12]).median,1000*.12/(1.12**(1/12)-1));
});
test('inflation compounds and the fee reduces the gross factor',()=>{
  const r=run({years:2,fee:1,inflation:6,saved:50000,sip:0},[10,-10]);
  close(r.median,50000*1.1*.9*.99*.99);
  close(r.target,12000*1.06**2);
});
test('a fully paused year can make a threshold impossible',()=>{
  const r=run({stop:12,shockYear:1});
  assert.equal(r.median,0);
  assert.equal(r.required,Infinity);
  assert.equal(r.share,0);
});
test('a missed withdrawal is never rescued by later deposits',()=>{
  const r=run({years:2,expense:20000,shockYear:1,target:1000},[0,0]);
  assert.equal(r.cashGap,1);
  assert.equal(r.unpaid,8000);
  assert.equal(r.hits,0);
  assert.equal(r.bands[1].mid,0);
  assert.equal(r.median,12000);
  assert.equal(r.required,1667);
  assert.equal(r.loss,1000);
  assert.equal(r.supported,0);
});
test('portfolio drawdown excludes contributions',()=>{
  const r=run({years:4},[0,-50,20,80]);
  close(r.dd,.5);assert.equal(r.wait,2);
});
test('a late crash only affects equity and overrides a flat period',()=>{
  const changes={years:3,flat:3,crash:40,sip:0,saved:100000,fixed:5};
  const r=run(changes,[55,55,55]);
  assert.equal(r.bands[2].mid,60000);
  close(run({...changes,equity:0},[55,55,55]).median,100000*1.05**3);
});
test('taper respects short plans and low starting weights',()=>{
  close(L.weight({...base,glide:true},1),1);
  close(L.weight({...base,glide:true,years:8},8),.2);
  close(L.weight({...base,glide:true,years:8,equity:10},8),.1);
});
test('delaying only new deposits resets step-up clock',()=>{
  const r=run({years:3,delay:1,step:10,saved:5000},[0,0,0]);
  assert.equal(r.bands[1].mid,5000);assert.equal(r.median,30200);
});
test('sustained losses and unrecovered years are bounded at deadline',()=>{
  const r=run({years:2},[-20,-20]);
  close(r.dd,.36);assert.equal(r.wait,2);assert.equal(r.below,1);
});
test('reproducible non-wrapping blocks preserve adjacent returns',()=>{
  for (const block of [1,2,3]){
    const q={...base,block};
    const x=L.sample([1,2,3,4],q,20);
    assert.deepEqual(x,L.sample([1,2,3,4],{...q,years:25},20));
    for(const row of x)for(let j=0;j<40;j++) if(j%block)assert.equal(row[j],row[j-1]+1);
  }
});
test('rolling windows preserve chronology, including worst year',()=>{
  const rows=L.replay({...base,years:3},data,2006);
  assert.equal(rows.length,18);assert.equal(rows[0].end,2008);
  assert.equal(rows.at(-1).end,2025);
  assert.equal(L.replay({...base,years:24},data,2006).length,0);
  assert.equal(Math.round(L.replay({...base,saved:100000,sip:0},data,2006).find(x=>x.start===2008).amount/100),487);
});
test('invalid inputs and incomplete paths fail explicitly',()=>{
  for(const p of [{years:0},{target:NaN},{step:26},{fee:-1},{equity:120},{stop:3,shockYear:2},{sip:Infinity}]){
    assert.throws(()=>run(p));
  }
  assert.throws(()=>run({years:2}));
  assert.throws(()=>L.sample([NaN,3],base));
  assert.throws(()=>L.run(base,[]));
});
test('reverse solver reaches the exact minimum on common paths',()=>{
  for (const patch of [{},{expense:500000,stop:6},{glide:true,crash:45},{flat:5,extraInflation:2},{step:0,years:1}]){
    const p={...L.defaults,...patch}, draws=L.sample(data,p);
    const x=L.run(p,draws);
    for(const goal of [60,75,85,90,95,99]){
      const sip=x.amountFor(goal);
      assert.ok(L.run({...p,sip},draws).share>=goal/100);
      if(sip>0)assert.ok(L.run({...p,sip:sip-1},draws).share<goal/100);
    }
  }
});
test('independent monthly simulation matches annual shortcut',()=>{
  const p={...L.defaults,step:6.5,expense:250000,stop:7,glide:true,crash:35,flat:1};
  for(const row of L.sample(globalThis.LAKSHYA_DATA.returns,p,120)){
    const result=L.run(p,[row],true);
    let balance=p.saved;
    for(let year=1;year<=p.years;year++){
      const equity=year===1?0:year===11?-35:row[year-1];
      const w=year<=7?.6:.6-(year-7)*.08;
      const annual=(1+(equity/100)*w+.06*(1-w))*.995;
      for(let month=1;month<=12;month++){
        balance*=annual**(1/12);
        if(year!==3 || month>7)balance+=13000*1.065**(year-1);
      }
      if(year===3)balance=Math.max(0,balance-250000);
      close(result.bands[year].mid,balance);
    }
  }
});
test('default run regression check against the local snapshot',()=>{
  const p=L.defaults;
  const r=L.run(p,L.sample(data,p),true);
  assert.equal(r.n,4000);assert.equal(r.hits,1927);assert.equal(r.required,17108);
  assert.equal(r.bands.length,13);
});
test('exact 10% growth funds a matching target without rounding up a rupee',()=>{
  const r=run({inflation:10,years:1,target:12000,sip:1100});
  assert.equal(r.share,1);
  assert.equal(r.required,1100);
  assert.equal(r.loss,0);
});
test('family split search matches exhaustive whole-rupee enumeration',()=>{
  const a=[0,50,100,35,Infinity,65,5],b=[100,50,0,60,0,30,Infinity];
  for (let budget=0;budget<=170;budget++) {
    const z=L.split(a,b,budget,0);
    const hits=x=>a.filter((lo,i)=>x>=lo && budget-x>=b[i]).length;
    assert.equal(z.best,Math.max(...Array.from({length:budget+1},(_,i)=>hits(i))));
    assert.equal(hits(z.bestFirst),z.best);
  }
});
test('family goals use aligned paths and cannot spend the same rupee twice',()=>{
  const plan={...base,sip:2000}, second={target:12000,saved:0,years:1};
  assert.equal(L.family(plan,second,[[0]],1000).both,1);
  assert.equal(L.family({...base,sip:1999},second,[[0]],1000).best,0);
  const z=L.family({...plan,years:3,crash:50,flat:2},second,[[0,0,0]],1000);
  assert.equal(z.two,1);
  assert.equal(L.family({...plan,expense:1000,shockYear:1},second,[[0]],1000).two,1);
});
test('identical annual equity performance can give different balances and drawdowns',()=>{
  const early=[-50,100,...Array(10).fill(0)];
  const late=[...Array(10).fill(0),-50,100];
  close(run({},[early]).median,13000);
  close(run({},[late]).median,13000);
  const flip=[100,-50,...Array(10).fill(0)];
  close(run({},[flip]).median,11500);
  close(run({},[early]).dd,.5);
  close(run({},[flip]).dd,.5);
  assert.throws(()=>L.sample([[0,1],[2,3]],base));
});
test('monthly replay matches direct cash ledger and month-end peaks across 150 paths',()=>{
  const p={...L.defaults,step:6.5,expense:300000,stop:7,glide:true,crash:35,flat:1};
  for(const row of L.sample(data,p,150)){
    const result=L.run(p,[row],true);
    let balance=p.saved, peak=1, index=1, drawdown=0;
    for(let year=1;year<=p.years;year++){
      const w=year<=7?.6:.6-(year-7)*.08;
      for(let m=1;m<=12;m++){
        const r=year===1?0:year===11?(m===1?-35:0):row[year-1][m-1];
        const growth=((1+r/100)*w+1.06**(1/12)*(1-w))*.995**(1/12);
        balance*=growth;
        index*=growth;
        peak=Math.max(peak,index);
        drawdown=Math.max(drawdown,1-index/peak);
        if(year!==3 || m>7)balance+=13000*1.065**(year-1);
      }
      if(year===3)balance=Math.max(0,balance-300000);
      close(result.bands[year].mid,balance);
    }
    close(result.dd,drawdown);
  }
});
test('a zero annual equity return can still conceal a deep midyear fall',()=>{
  const r=run({saved:100000,sip:0},[[-50,100,...Array(10).fill(0)]]);
  close(r.median,100000);
  close(r.dd,.5);
});