'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../app/markets');
const close=(a,b,t=1e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<t,a+' expected '+b);
const year=(v=0)=>Array(12).fill(v);
const fake=(eq,gold,gilt)=>({start:2007,monthly:[year(33),...eq],
  gold:{start:2008,months:gold},gilt:{start:2008,months:gilt}});
const single={...M.defaults,to:2008,years:1};
test('A running peak includes starting capital and recovery is the first return to the same peak',()=>{
  const z=M.stats([-20,25,10,-5,5],0,2);
  assert.deepEqual([z.peak,z.trough,z.recovered],[0,1,2]);
  close(z.low,-20);close(z.value[2],100);close(z.draw[4],-5);
  assert.equal(M.stats([0,20,-50,10],0,3).recovered,null);
  const later=M.stats([0,10,-10,20,-30,10],0,1);
  assert.deepEqual([later.peak,later.trough,later.recovered],[4,5,null]);
});
test('Volatility uses the sample denominator and downside includes zero shortfalls',()=>{
  const z=M.stats([3,-1,2,0],0,2);
  close(z.volatility,Math.sqrt(12*10/3));close(z.downside,Math.sqrt(3));
  close(z.sharpe,12/z.volatility);close(z.sortino,12/z.downside);
  close(z.calmar,z.cagr);close(z.low,-1);
  assert.equal(z.negative,1);
});
test('Zero risk, zero falls and constant series leave undefined ratios blank',()=>{
  const z=M.stats(year(),0,12);
  assert.deepEqual([z.sharpe,z.sortino,z.calmar,z.recovered],[null,null,null,null]);
  assert.equal(M.correlation([1,1],[2,3]),null);
  assert.equal(z.rolling.length,1);assert.equal(z.losses,0);
  close(M.correlation([4,2,3],[6,2,4]),1);
  close(M.correlation([4,2,3],[-6,-2,-4]),-1);
});
test('Reference rate changes excess return measures only and uses a geometric monthly equivalent',()=>{
  const a=[1,-2,1,2,0,0,0,0,0,0,0,0],x=M.stats(a,0,12),y=M.stats(a,6,12);
  close(x.cagr,y.cagr);assert.deepEqual(x.value,y.value);assert.deepEqual(x.draw,y.draw);
  close(x.sharpe-y.sharpe,1200*(1.06**(1/12)-1)/x.volatility);
  assert.ok(x.downside<y.downside);
});
test('Mixed assets rebalance monthly, using the correct dates even with extra equity history',()=>{
  const e=year(),g=year(),b=year();
  e[0]=50;e[1]=-40;g[0]=-20;g[1]=30;b[0]=5;b[1]=1;
  const z=M.compare(fake([e],[g],[b]),single);
  close(z.series[0].value[12],100*1.295*.793);
  close(z.series[1].cagr,-10);close(z.series[2].cagr,4);
  assert.equal(z.dates[0],'2007-12');assert.equal(z.dates[12],'2008-12');
});
test('Every rolling result matches a fresh investment in that window',()=>{
  const a=Array.from({length:62},(_,i)=>(i*17%23)-9);
  for(const w of [12,36,60]){
    const z=M.stats(a,5,w);
    assert.equal(z.rolling.length,a.length-w+1);
    z.rolling.forEach((v,i)=>{
      const log=a.slice(i,i+w).reduce((p,r)=>p+Math.log1p(r/100),0);
      close(v,100*Math.expm1(log*12/w));
    });
    assert.equal(z.rolling[z.worstStart],z.worst);
    assert.equal(z.rolling[z.bestStart],z.best);
  }
});
test('Date choice isolates a full calendar year and a single holding',()=>{
  const x=fake([year(2),year(1)],[year(5),year(0)],[year(0),year(-2)]);
  const z=M.compare(x,{...single,from:2009,to:2009,equity:100,gold:0});
  close(z.series[0].cagr,100*(1.01**12-1));
  close(z.series[0].value[12],z.series[1].value[12]);
  assert.equal(z.dates[1],'2009-01');assert.equal(z.dates[12],'2009-12');
});
test('CSV retains an opening anchor, the first window and an unrecovered drawdown',()=>{
  const data=fake([year(-1)],[year()],[year()]);
  const z=M.compare(data,single),rows=M.csv(z,data);
  const start=rows.findIndex(row=>row[0]==='Month');
  assert.equal(rows.length-start,14);
  assert.deepEqual(rows[start+1].slice(0,5),['2007-12',undefined,100,0,undefined]);
  close(rows.at(-1)[4],z.series[0].cagr);
  assert.equal(rows.find(r=>r[0]==='Your mix')[14],'');
});
test('Reject bad periods, gaps, invalid percentages and malformed assets',()=>{
  const d=fake([year()],[year()],[year()]);
  for(const edit of [{years:2},{from:2009},{to:2009},{equity:95},{gold:-1},{rate:NaN},{rate:21},{gold:.1},{from:2007}]){
    assert.throws(()=>M.compare(d,{...single,...edit}));
  }
  d.gold.months[0][2]=undefined;
  assert.throws(()=>M.compare(d,single));
  assert.throws(()=>M.stats([-100,1],0,1));
  assert.throws(()=>M.correlation([1,2],[2,3,4]));
});


test('Constant prices use the initial December and each monthly index before calculating risk',()=>{
  const d=fake([year(1)],[year()],[year(-1)]);
  d.start=2013;d.gold.start=d.gilt.start=2014;
  const p={...single,from:2014,to:2014};
  const nominal=M.compare(d,p);
  const levels=Object.fromEntries(nominal.dates.map((k,i)=>[k,150+Math.sin(i)*4+i]));
  d.priceIndex={levels};
  const real=M.compare(d,{...p,real:true});
  for(const [i,s] of real.series.entries()){
    for(let t=0;t<=12;t++){
      close(s.value[t],nominal.series[i].value[t]*levels['2013-12']/levels[real.dates[t]]);
    }
    close(s.cagr,s.value[12]-100);
    const peak=Math.max(...s.value);
    assert.ok(s.low<=100*(s.value[12]/peak-1)+1e-9);
  }
  assert.notEqual(real.series[0].volatility,nominal.series[0].volatility);
  assert.throws(()=>M.compare(d,{...p,from:2013,real:true}));
  delete levels['2014-05'];
  assert.throws(()=>M.compare(d,{...p,real:true}),/incomplete/);
  assert.deepEqual(M.compare(d,p),nominal);
});