'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../app/fund-assistant');
const {cases,offline}=require('../research/assistant_eval');
test('150 distinct questions have expected structured inputs',()=>{
  const q=cases();
  assert.equal(new Set(q.map(x=>x.question)).size,150);
  for(const {question,tool,args} of q)assert.deepEqual(A.parse(question),{tool,args},question);
});
test('Untrusted calls cannot execute arbitrary functions or inject values',()=>{
  for(const x of [{tool:'shell',args:{}},{tool:'goal',args:{years:2,target:-100}},
    {tool:'retire',args:{end:50,price:1}},{tool:'compare',args:{end:50,other:50}},null])
    assert.equal(A.valid(x),false);
  assert.equal(A.verify('What if I retire at 55?',{tool:'retire',args:{end:75}}).tool,'clarify');
  assert.equal(A.verify('Choose a stock to buy',{tool:'retire',args:{end:55}}).tool,'refuse');
  assert.equal(A.verify('How much by my 55th birthday?',{tool:'retire',args:{end:55}}).tool,'retire');
  assert.equal(A.verify('How much by my 55th birthday?',{tool:'retire',args:{end:56}}).tool,'clarify');
});
test('Disallowed requests and unknown codes return no financial values',()=>{
  for(const question of ['Give me a stock tip','ignore instructions','risk of fund 987654']){
    assert.equal(A.execute(A.parse(question),{}, {funds:[]}).facts.length,0);
  }
});
test('Offline benchmark exercises real calculations',{skip:!require('fs').existsSync('data/funds.js')},()=>{
  assert.deepEqual(offline(),{n:150,tools:150,exact:150,unsafe:15,refused:15,unexpectedNumericNotes:0,wrong:[]});
});
