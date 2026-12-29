'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {review}=require('../app/review'),age=require('../app/projection');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
const plan={eq:0,gold:0,gilt:0,cash:1000,fixed:0,step:0,end:26};
const base={version:1,plan};
function cli(input){
  const r=spawnSync(process.execPath,[require.resolve('../research/review')],{input,encoding:'utf8'});
  assert.equal(r.stderr,'');
  return {status:r.status,value:JSON.parse(r.stdout)};
}
test('shared projection and local API agree on a one-year change',()=>{
  const req={...base,trial:{cash:1250}},z=review(data,req);
  assert.deepEqual(cli(JSON.stringify(req)),{status:0,value:z});
  assert.equal(z.delta[1].paid,3000);
  assert.equal(z.delta[1].mid,3000);
  assert.equal(z.trial.years[1].today,15000/1.06);
  assert.equal(z.trial.assets[3].share,1);
  assert.equal(z.baseline.total,1000);
  assert.equal(z.baseline.years[0].age,25);
});
test('same sampled years as By age, with locked savings separated',()=>{
  const q={...age.defaults,ppf:500,end:36,expense:20000,shock:5};
  const z=review(data,{version:1,plan:q,trial:{eq:4500}});
  const direct=age.compareMonthly(q,age.paths(data,q),{...q,eq:4500});
  assert.equal(z.trial.years.at(-1).mid,direct.mid);
  assert.equal(z.trial.available,direct.available);
  assert.equal(z.trial.locked,true);
  assert.ok(z.trial.available<direct.mid);
  assert.equal(z.meta.paths,4000);
  assert.ok(!('openings' in z.trial));
});
test('unchanged and empty portfolios produce zero changes',()=>{
  const z=review(data,{...base,plan:{...plan,cash:0}});
  assert.ok(z.baseline.assets.every(a=>a.share===0));
  assert.deepEqual(z.baseline,z.trial);
  assert.ok(z.delta.every(d=>!d.mid&&!d.paid));
});
test('strict requests never echo rejected content',()=>{
  for(const req of [{},null,{...base,version:2},{...base,trial:null},{...base,plan:[]},
    {...base,plan:{end:'60'}},{...base,trial:{ppf:12}},{...base,trial:{age:50}},{...base,trial:{eq:-1}}])
    assert.throws(()=>review(data,req));
  for(const [input,error] of [['{','invalid_json'],['a'.repeat(16385),'request_too_large'],
    ['{"version":1,"plan":{"__proto__":"private"}}','invalid_request']]){
    assert.deepEqual(cli(input),{status:1,value:{error}});
  }
});
