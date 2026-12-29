'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const A=require('../app/allocation'),L=require('../app/engine');
require('../data/series');
const data=globalThis.LAKSHYA_DATA,p=L.defaults,c=A.defaults;
const years=A.history(data),z=A.compare(data,p,c,400);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
test('Feasible grid and efficient frontier are independently nondominated',()=>{
  assert.equal(z.points.length,109);
  for(const v of z.points){
    close(v.w.reduce((a,b)=>a+b),1);
    assert.ok(v.w[0]<=.8&&v.w[1]<=.3&&v.w[2]>=.1);
    close(v.contributions.reduce((a,b)=>a+b),1);
    const dominated=z.points.some(b=>b.vol<=v.vol&&b.annual>v.annual);
    assert.equal(z.frontier.includes(v),!dominated);
  }
  assert.deepEqual(A.grid({...c,minGilt:100}),[[0,0,1]]);
  assert.throws(()=>A.grid({...c,maxEq:53}));
});
test('Each method attains its stated training objective and ignores later returns at selection',()=>{
  const keys=['vol','parity','diversification','cvar','share'];
  const changed=structuredClone(data);
  changed.gold.months.at(-1).fill(40);
  const later=A.compare(changed,p,c,400);
  z.methods.forEach((m,i)=>{
    const key=keys[i],select=[2,4].includes(i)?Math.max:Math.min;
    close(m[key],select(...z.points.map(q=>q[key])));
    assert.deepEqual(m.w,later.methods[i].w);
  });
  assert.notEqual(z.methods[1].later.annual,later.methods[1].later.annual);
});
test('CVaR includes fractional observations and annual risk matches independent portfolio series',()=>{
  const hist=A.market(years.slice(10)),w=[.45,.3,.25],r=A.stats(w,hist);
  const v=hist.returns.map(a=>a[0]*.45+a[1]*.30+a[2]*.25).sort((a,b)=>a-b);
  const mean=v.reduce((a,b)=>a+b)/96;
  close(r.cvar,-(v[0]+v[1]+v[2]+v[3]+.8*v[4])/4.8);
  close(r.vol,Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/8));
  close(r.annual,12*mean);
});
test('Allocation and goal engine agree under matched equity-gilt paths, fees and shocks',()=>{
  const config={...p,defensive:'gilt',flat:2,expense:10000,delay:2,stop:4,shockYear:5,crash:20};
  const draws=L.sample(years,config,600);
  const paths=A.scenarios(years,config,600);
  for(const glide of [true,false]){
    const q=L.run({...config,glide},draws);
    const r=A.goal([.6,0,.4],config,years,paths,glide,true);
    close(q.share,r.share);close(q.median,r.median);close(q.low,r.low);
  }
});
test('Glide path keeps gold, respects caps and never raises low equity',()=>{
  assert.deepEqual(A.weights([.1,.2,.7],p,p.years-1,true),[.1,.2,.7]);
  for(const w of A.grid(c)){
    const terminal=A.weights(w,p,p.years-1,true);
    close(terminal[0],Math.min(.2,w[0]));close(terminal[1],w[1]);
    assert.ok(terminal[2]>=w[2]-1e-10);
  }
});
test('Cash-first trades conserve every rupee and cap the externally funded tax',()=>{
  const [cash,limited,full]=A.rebalance(c,[.2,.2,.6]);
  close(cash.sold,0);close(cash.levy,0);
  close(full.sold,240000);close(full.gain,96000);close(full.levy,14400);
  close(full.distance,0);close(limited.levy,2000);
  for(const v of [cash,limited,full])close(v.final.reduce((a,b)=>a+b),550000);
  assert.ok(limited.distance<cash.distance&&limited.distance>0);
  close(A.rebalance({...c,levy:0},[.2,.2,.6])[1].distance,0);
  close(A.rebalance({...c,holding:0},[.2,.2,.6])[0].distance,0);
  assert.throws(()=>A.rebalance({...c,currentGold:50},[.2,.2,.6]));
});
