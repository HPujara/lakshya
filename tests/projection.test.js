'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const age=require('../app/projection');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
const p={...age.defaults,eq:0,cash:0,gold:0,age:25,end:26,step:0,fixed:0};
const simulate=changes=>{const q={...p,...changes};return age.run(q,age.paths(data,q,16));};
const close=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-5,Math.abs(b)*1e-10),a+' vs '+b);

test('no target is required and zero inputs do not grow',()=>{
  assert.ok(!Object.hasOwn(age.defaults,'target'));
  assert.equal(simulate({}).mid,0);
  assert.equal(simulate({cash:1000,cashStart:45000}).mid,57000);
});
test('fixed-only results have no market uncertainty',()=>{
  const z=simulate({cash:1000,cashStart:10000,fixed:12});
  close(z.mid,11200+1000*.12/(1.12**(1/12)-1));
  assert.equal(z.low,z.high);
  assert.equal(z.paid,22000);
  close(z.gain,z.mid-22000);
});
test('the chosen ages control deposits, starting balances and step-ups',()=>{
  const z=simulate({end:27,cash:1000,cashStart:5000,step:10,pause:4});
  assert.equal(z.bands[0].age,25);assert.equal(z.bands[2].age,27);
  close(z.paid,26200);close(z.mid,26200);
  assert.equal(simulate({age:18,end:60,cash:1000}).paid,504000);
  assert.equal(simulate({age:10,end:70,cash:1000}).bands.length,61);
});
test('invalid ages, installments and shock dates are rejected',()=>{
  for(const patch of [{age:26},{end:20},{age:5,end:69},{gold:-1},{cash:NaN},{ppf:450},{ppf:525},{ppf:12550},{shock:3,pause:1}]){
    assert.throws(()=>simulate(patch));
  }
  assert.equal(simulate({ppf:12500}).paid,150000);
});
test('PPF before and after cutoff uses the correct eligible balance',()=>{
  const z=simulate({ppf:1000,ppfRate:12});
  const q=simulate({ppf:1000,ppfRate:12,early:false});
  close(z.mid,12000+780);close(q.mid,12000+660);
  assert.equal(z.available,0);assert.equal(z.ppf.locked,true);
});
test('PPF full maturity and optional extension follow fiscal-year boundaries',()=>{
  const f={...p,end:47,ppf:1000,ppfRate:0};
  const rows=age.ppfSchedule(f), ext=age.ppfSchedule({...f,extend:true});
  assert.equal(rows[15].locked,true);assert.equal(rows[16].locked,false);
  assert.equal(rows[22].amount,192000);assert.equal(ext[17].locked,true);
  assert.equal(ext[21].locked,false);assert.equal(ext[22].amount,264000);
});
test('a missed expense cannot draw on PPF or create debt',()=>{
  const z=simulate({cash:1000,ppf:500,ppfRate:0,expense:20000});
  assert.equal(z.missed,1);assert.equal(z.mid,6000);assert.equal(z.gain,0);
  assert.equal(z.available,0);
});
test('paired returns are never drawn from different years',()=>{
  const config={...p,end:27,eqStart:100,goldStart:100};
  const d=age.paths(data,config,50);
  for(const row of d.sample)assert.equal(row[1],row[0]+1);
  d.equity=d.equity.map((_,i)=>[i,...Array(11).fill(0)]);
  d.gold=d.gold.map((_,i)=>[-i,...Array(11).fill(0)]);
  const z=age.run(config,d);
  close(z.bands[1].low,200);close(z.bands[1].high,200);
  assert.equal(d.equity.length,18);
  assert.throws(()=>age.paths({...data,gold:{...data.gold,months:d.gold.slice(1)}},config));
});
test('yearly shortcut agrees with direct month-end ledger on 100 paired paths',()=>{
  const q={...age.defaults,fee:.55,eqStart:150000,goldStart:50000,cashStart:45000,pause:4,
    shock:2,expense:425000,step:6.5,crash:40,flat:3};
  const d=age.paths(data,q,100);
  for(const row of d.sample){
    const z=age.run(q,{...d,sample:[row]});
    let e=q.eqStart,g=q.goldStart,c=q.cashStart,paid=e+g+c;
    for(let y=1;y<=35;y++){
      const year=row[y-1];
      for(let m=0;m<12;m++){
        const er=y===34?(m===0?-40:0):y<=3?0:d.equity[year][m];
        const f=.9945**(1/12);
        e*=f*(1+er/100);g*=f*(1+d.gold[year][m]/100);c*=f*1.06**(1/12);
        if(y!==2||m>=4){
          const step=1.065**(y-1);
          e+=9000*step;g+=2000*step;c+=4000*step;paid+=15000*step;
        }
      }
      if(y===2){
        let due=425000;
        const a=Math.min(c,due);c-=a;due-=a;
        const b=Math.min(g,due);g-=b;due-=b;
        e=Math.max(0,e-due);
      }
      close(z.bands[y].mid,e+g+c);close(z.bands[y].paid,paid);
    }
  }
});
test('default scenario is repeatable and inflation changes only real values',()=>{
  const q=age.defaults,d=age.paths(data,q);
  const z=age.run(q,d);
  close(z.mid,120723382.033845);close(z.paid,16257655.32333);
  const second=age.run({...q,inflation:2},age.paths(data,q));
  close(z.mid,second.mid);
  assert.equal(z.bands.at(-1).age,60);
  assert.ok(z.low<z.mid&&z.high>z.mid);
});

test('Pinned mix captures only monthly amounts, even if the original plan changes',()=>{
  const old={...p,cash:1000,cashStart:900,end:60,step:10};
  const pin=age.monthlyMix(old);
  old.cash=9000;
  assert.deepEqual(pin,{eq:0,gold:0,gilt:0,cash:1000,ppf:0});
  const q={...p,cash:2000,cashStart:4000,age:34,end:35};
  const draws=age.paths(data,q,16);
  const z=age.compareMonthly(q,draws,pin);
  assert.equal(z.mid,16000);
  assert.equal(z.bands[1].age,35);
  assert.equal(age.run(q,draws).mid-z.mid,12000);
});
test('Matched monthly comparisons share the sampled years, PPF options and stresses',()=>{
  const q={...age.defaults,expense:250000,shock:8,ppfRate:6.5,block:3,ppf:1200};
  const draws=age.paths(data,q,64);
  const pin=age.monthlyMix(q);
  const current={...q,eq:5000,ppf:0,gilt:10000};
  assert.deepEqual(age.compareMonthly(current,draws,pin),age.run(q,draws));
  assert.throws(()=>age.compareMonthly(current,draws,{...pin,ppf:12550}));
});

test('Retirement uses the actual order of accessible path balances before percentile sorting',()=>{
  const q={...p,eqStart:10000,cashStart:2000,ppf:1000};
  const d=age.paths(data,q,3);
  for(const [i,k] of [1,0,2].entries())d.sample[i][0]=k;
  const z=age.run(q,d);
  const a=[1,0,2].map(k=>2000+10000*d.equity[k].reduce((m,v)=>m*(1+v/100),1));
  assert.ok(a[0]>a[1]);
  z.openings.forEach((o,i)=>{close(o.cash,a[i]);assert.equal(o.annuity,0);});
  close(z.available,a.slice().sort((x,y)=>x-y)[1]);
  close(z.mid-z.available,z.ppf.amount);
});
test('A PPF balance enters retirement once at full maturity and is excluded during a locked extension',()=>{
  for(const [years,extend,eligible] of [[15,false,false],[16,true,true],[17,true,false],[17,false,true],[21,true,true]]){
    const z=simulate({end:p.age+years,ppf:1000,extend,cash:500});
    assert.equal(z.ppf.locked,!eligible);
    for(const o of z.openings)close(o.cash,years*12*500+(eligible?z.ppf.amount:0));
  }
});
test('Earlier missed expenses reduce opening cash but never create an extra retirement withdrawal',()=>{
  const z=simulate({cash:100,expense:1300,ppf:1000});
  assert.equal(z.missed,1);assert.ok(z.mid>0);
  assert.ok(z.openings.every(o=>o.cash===0&&o.annuity===0));
});
test('By age to retirement uses each starting balance and an independent market sequence',()=>{
  const I=require('../app/income'),L=require('../app/engine');
  const q={...age.defaults,gilt:500,ppf:1000,end:45,extend:true};
  const z=age.run(q,age.paths(data,q,31));
  const r={...I.defaults.retire,age:q.end,end:75};
  const plan={...L.defaults,defensive:'gilt'};
  const paths=L.sample(L.history(data,plan),plan,z.n,I.seed);
  const result=I.run(r,paths,z.openings);
  close(z.available,result.opening.mid);
  assert.equal(result.purchase.mid,0);
  assert.equal(result.hits,z.openings.reduce((count,o,i)=>count+I.run({...r,cash:0},[paths[i]],[o]).hits,0));
  assert.notEqual(result.opening.low,result.opening.high);
});

test('Retirement spending converts purchasing power once and keeps the entered amount in exports',()=>{
  const q={...age.defaults,extraInflation:2};
  const current=age.spendingAtRetirement(q,50000,true);
  assert.equal(current.nominal,Math.round(50000*1.08**35));
  assert.equal(current.entered,50000);assert.equal(current.current,50000);
  const future=age.spendingAtRetirement(q,current.nominal,false);
  assert.equal(future.nominal,current.nominal);
  assert.ok(Math.abs(future.current-50000)<0.5);
  assert.equal(age.spendingAtRetirement(age.defaults,50000,true).nominal,384304);
  assert.equal(age.spendingAtRetirement({...q,inflation:0,extraInflation:0},50000,true).nominal,50000);
  assert.throws(()=>age.spendingAtRetirement(q,10000000,true),/model limit/);
  assert.throws(()=>age.spendingAtRetirement(q,0,false));
});