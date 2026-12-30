'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../app/history-checks'),M=require('../app/markets');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
test('separate peak episodes, ties, partial recoveries and open declines',()=>{
  const value=[100,100,90,95,85,100,110,100,109];
  const z=H.episodes({p:{},series:[{name:'x',value}],dates:value.map((_,i)=>String(i)),weights:[100,0,0]},0);
  assert.deepEqual(z.rows.map(x=>[x.peak,x.low,x.end,x.duration]),[[1,4,5,4],[6,7,null,2]]);
  assert.equal(z.csv.at(-1)[2],'Open');
});
test('every deepest drop matches the original independent market summary',()=>{
  for(const real of [false,true])for(const from of [2014,2016,2020,2023]){
    const model=M.compare(data,{...M.defaults,real,from});
    for(let i=0;i<4;i++){
      const z=H.episodes(model,i),r=z.rows[0],s=model.series[i];
      assert.ok(Math.abs(r.loss-s.low)<1e-10);
      assert.equal(r.end,s.recovered);
      for(const row of z.rows)for(const [j,t] of model.series.entries())
        assert.equal(row.changes[j],100*(t.value[row.low]/t.value[row.peak]-1));
    }
  }
});
test('all release cutoffs exclude later corrections including exported fields',()=>{
  const z=data.vintages;
  for(const date of new Set(z.releases.map(x=>x.released))){
    const a=H.known(z,date);
    assert.equal(a.rows.filter(r=>r.final).length,z.releases.filter(x=>x.stage==='final'&&x.released<=date).length);
    for(const r of a.rows)assert.ok(r.current.released<=date);
  }
  const old=H.known(z,'2025-03-11'),latest=H.known(z,'2026-02-12');
  assert.equal(old.rows[0].current.yoy,4.31);
  assert.equal(old.csv.at(-1)[4],'');
  assert.equal(latest.rows[0].current.yoy,4.26);
  assert.deepEqual(latest.rows.map(r=>r.basisPoints).filter(Boolean),[-5,6,-10]);
  assert.equal(H.known(z,'2025-01-31').rows.length,0);
  assert.throws(()=>H.known(z,'2025-02-30'));
});
