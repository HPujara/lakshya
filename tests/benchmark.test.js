'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../app/engine'),B=require('../research/benchmark');
const {configuration}=require('../research/goal_validation');
require('../data/series');
require('../data/validation');
const d=globalThis.LAKSHYA_DATA,history=L.history(d,configuration(1));
const report=globalThis.GOAL_VALIDATION.benchmark;
test('Distribution error agrees with a double sum including ties',()=>{
  for(const sample of [[100],[0,2],[1,1,2,4,5,10],[0,1,1,1]])for(const y of [0,1,5,100]){
    const loss=B.score(sample,y,3);
    const n=sample.length;
    let expected=0;
    for(const a of sample){
      expected+=Math.abs(a-y)/n;
      for(const b of sample)expected-=Math.abs(a-b)/(2*n*n);
    }
    assert.ok(Math.abs(loss.crps-expected)<1e-8);
    assert.ok(Math.abs(loss.loss50-.5*Math.abs(loss.mid-y))<1e-8);
  }
  assert.throws(()=>B.score([2,1],0,0));
  assert.throws(()=>B.score([],0,0));
});
test('Inclusive hurdle, coverage and asymmetric quantile scores',()=>{
  const x=B.score([10,20],20,20);
  assert.equal(x.covered,0);assert.equal(x.width,8);assert.equal(x.prob,.5);
  assert.equal(x.brier,.25);assert.equal(x.loss10,.9);assert.equal(x.loss90,.9);
  assert.equal(B.score([15],15,15).brier,0);
});
test('Changing the skipped year and future data cannot alter earlier forecasts',()=>{
  const changed=history.map((r,i)=>i>=10?{equity:Array(12).fill(-8),gilt:Array(12).fill(1)}:r);
  const a=B.evaluate(history,2008,configuration,32);
  const b=B.evaluate(changed,2008,configuration,32);
  let checked=0;
  for(const [i,row] of a.entries()){
    assert.equal(row.through+2,row.from);
    if(row.from===2019){
      checked++;
      for(const key of ['prob','low','mid','high','width'])assert.equal(row[key],b[i][key]);
      assert.notEqual(row.actual,b[i].actual);
    }
    if(row.to<2018)assert.deepEqual(row,b[i]);
  }
  assert.equal(checked,30);
});
test('Offline research report has all paired outcomes and disjoint counts',()=>{
  const rows=B.evaluate(history,2008,configuration);
  assert.equal(rows.length,210);
  assert.deepEqual(rows,report.trials);
  assert.deepEqual(B.summary(rows),report.summary);
  assert.equal(report.summary.length,30);
  for(let i=0;i<rows.length;i+=2){
    const a=rows[i],b=rows[i+1];
    assert.equal(a.paths,4000);
    assert.equal(b.paths,a.through-2008+2-a.years);
    assert.equal(a.actual,b.actual);assert.equal(a.hurdle,b.hurdle);
  }
  for(const r of report.summary)assert.equal(r.disjoint,({1:9,3:3,5:1})[r.years]);
});