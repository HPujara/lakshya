'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../app/replay'),L=require('../app/engine'),A=require('../app/projection');
require('../data/series');
const d=globalThis.LAKSHYA_DATA;
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
test('Rolling starts include the final month and reproduce January replays',()=>{
  for(const defensive of ['gilt','fixed'])for(const history of ['full','recent']){
    const p={...L.defaults,defensive,history};
    const rows=R.windows(d,p);
    const years=L.replay(p,L.history(d,p),defensive==='fixed'?2006:2008);
    assert.equal(rows.length,history==='recent'?37:defensive==='fixed'?97:73);
    assert.equal(rows.at(-1).end,'2025-12');
    for(const [i,x] of years.entries()){
      assert.equal(x.amount,rows[12*i].amount);
      assert.equal(x.hit,rows[12*i].hit);
    }
  }
});
test('The worst default starting month and the miss count are reproducible',()=>{
  const rows=R.windows(d,L.defaults);
  assert.equal(rows.filter(r=>r.hit).length,47);
  assert.equal(rows.sort((a,b)=>a.amount-b.amount)[0].start,'2008-04');
  assert.equal(R.windows(d,{...L.defaults,years:20}).length,1);
  assert.equal(R.windows(d,{...L.defaults,years:21}).length,0);
});
test('Off-calendar paired windows match a separate monthly ledger with fees and withdrawal',()=>{
  const p={...L.defaults,defensive:'gilt',years:3,stop:5,shockYear:2,expense:70000,step:9,crash:40,flat:1};
  const equity=d.monthly.slice(2).flat(),gilt=d.gilt.months.flat();
  for(const i of [1,5,11,60,99]){
    const row=R.windows(d,p)[i];
    let value=p.saved;
    for(let t=0;t<36;t++){
      value*=(1+(.6*equity[t+i]+.4*gilt[t+i])/100)*.995**(1/12);
      if(t<12||t>=17)value+=13000*1.09**Math.floor(t/12);
      if(t===23)value=Math.max(0,value-70000);
    }
    close(row.amount,value);
  }
});
test('A forced year replaces only the chosen block and preserves the original draws',()=>{
  const p={...L.defaults,years:3,flat:2,crash:30,expense:100000,stop:4,shockYear:2,defensive:'gilt'};
  const years=L.history(d,p),paths=L.sample(years,p,18),before=structuredClone(paths);
  const clean={...p,flat:0,crash:0};
  for(const [i,timing] of ['first','middle','last'].entries()){
    const z=R.episodes(d,p,paths,false,timing);
    assert.equal(z.planYear,i+1);
    close(z.baseline.median,L.run(clean,paths).median);
    for(const event of z.cases){
      const patched=before.map(row=>row.map((x,j)=>i===j?years[event.year-2008]:x));
      const v=L.run(clean,patched);
      close(event.median,v.median);
      close(event.met,v.share);
    }
  }
  assert.deepEqual(paths,before);
});
test('One-year age replay uses equity, gold and gilt together without altering PPF',()=>{
  const p={...A.defaults,end:26,gilt:1200,ppf:500,crash:80};
  const draws=A.paths(d,p,16),before=structuredClone(draws);
  for(const event of R.episodes(d,p,draws,true,'last').cases){
    const y=event.year-2008;
    const account=(a,x)=>a.reduce((b,r)=>b*(1+r/100)+x,0);
    const expected=account(d.monthly[y+2],9000)+account(d.gold.months[y],2000)+account(d.gilt.months[y],1200)
      +account(Array(12).fill(100*(1.06**(1/12)-1)),4000)+A.ppfSchedule(p)[1].amount;
    close(expected,event.median);
    assert.equal(event.high,event.low);
    assert.equal(Object.hasOwn(event,'met'),false);
  }
  assert.deepEqual(draws,before);
});
test('Episode charts use gross chained returns and reject corrupt months',()=>{
  assert.throws(()=>R.indexLevels([0]));
  assert.throws(()=>R.indexLevels(Array(12).fill(NaN)));
  assert.equal(R.indexLevels([-50,100,...Array(10).fill(0)]).at(-1),100);
});