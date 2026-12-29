'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {answer,topics,fallback}=require('../app/guide');
const {review}=require('../app/review');
const Life=require('../app/life'),Lab=require('../app/engine'),H=require('../app/household');
require('../data/series');
const data=globalThis.LAKSHYA_DATA;
const z=review(data,{version:1,plan:{age:35,end:46,ppf:1000,expense:300000,shock:3,extraInflation:2},trial:{gold:400,eq:0}});
const {base:a,change:b,gained,lost}=Life.compare(data,{...Life.defaults,longer:0},H.defaults,Lab.defaults,
  {years:8,saved:0,target:1200000},5000,null,36);
const story={a,b,gained,lost};
const money=x=>'₹'+Math.round(x).toLocaleString('en-IN');
const nums=s=>s.match(/₹-?\d+(?:,\d+)*|\d+(?:,\d+)*(?:\.\d+)?%?/g)||[];
test('all suggested questions resolve without free-form generation',()=>{
  for(const [mode,context] of [['life',story],['review',z]])for(const [,q] of topics[mode]){
    const result=answer(mode,context,1,q);
    assert.notEqual(result,fallback,q);
    assert.ok(nums(result).length,q);
  }
});
test('every annual rupee figure matches the engine at each age',()=>{
  z.baseline.years.forEach((r,i)=>{
    const q=z.trial.years[i],d=z.delta[i];
    for(const [question,expected] of [
      ['How much will I have at age '+r.age+'?',[r.mid,q.mid]],
      ['Compare',[d.mid,d.paid]],['inflation',[q.mid,q.today,r.today]],
      ['risk',[q.low,q.high]],['paid in',[r.paid,q.paid]],['PPF',[z.baseline.available,z.trial.available]]
    ]){
      const text=answer('review',z,question.startsWith('How')?0:i,question);
      assert.deepEqual(nums(text).filter(n=>n.startsWith('₹')),expected.map(money));
    }
  });
  assert.match(answer('review',z,1,'inflation'),/8%/);
  assert.match(answer('review',z,1,'expense'),/₹3,00,000 in year 3/);
  assert.match(answer('review',z,1,'balance at 99'),/35 through 46/);
});
test('life event answers use matching paths and conditional outcomes',()=>{
  const percent=x=>(x*100).toFixed(1)+'%';
  for(const [q,k] of [['everything funded','complete'],['goals','goals'],['retirement','coverage']])
    assert.deepEqual(nums(answer('life',story,0,q)).filter(x=>x.endsWith('%')),[percent(a[k]),percent(b[k])]);
  assert.deepEqual(nums(answer('life',story,0,'paths')),[a.n,gained,lost].map(String));
});
test('unsupported prompts cannot expose amounts, change inputs or echo text',()=>{
  const copy=JSON.stringify(z);
  for(const q of [undefined,'','Which fund should I buy?','guarantee my balance','<img src=x>','send 9911991199',
    'change my equity to 5000','balance at 60 and buy gold','PPF at age 40','password: xyz','a'.repeat(141)]){
    assert.equal(answer('review',z,0,q),fallback);
  }
  assert.equal(JSON.stringify(z),copy);
});
