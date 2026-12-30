'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../app/engine'),R=require('../app/ml-policy'),W=require('../app/plan-writer');
const {fit,training,monitor,drawdown}=require('../research/risk');
const {p,draws,model,limits}=require('../research/risk_demo')();
test('Frozen forecasts exclude future labels and use only complete periods',()=>{
  assert.equal(model.n,226);assert.equal(model.neighbors,217);
  assert.equal(model.check.n,94);assert.equal(model.check.windows,85);
  const prefix=draws[0].slice(0,10).flat(),before=training(prefix);
  const all=prefix.concat([88,-66,70]);
  assert.deepEqual(before,training(all.slice(0,prefix.length)));
  assert.notEqual(before.forecast,training(all).forecast);
  assert.ok(Math.abs(drawdown([50,-20,1])-20)<1e-8);
  assert.throws(()=>fit({monthly:[[]]}));
});
test('Drift monitor separates reference and current forecast errors',()=>{
  assert.equal(monitor([...Array(24).fill(1),...Array(12).fill(2)]).alert,true);
  assert.equal(monitor(Array(25).fill(5)).alert,false);
});
test('Risk profile considers tolerance, horizon, reserves and observed neighbours',()=>{
  const m={...model,downside:20};
  assert.equal(R.profile(m,p,limits).ceiling,.5);
  assert.equal(R.profile(m,p,{...limits,reserve:0}).ceiling,.25);
  assert.equal(R.profile(m,{...p,years:2},limits).ceiling,.2);
  assert.equal(R.profile(m,p,{...limits,tolerance:45}).ceiling,.6);
  assert.throws(()=>R.policy(m,p,{...limits,budget:-1}));
  assert.equal(R.downside(Array(20).fill({x:[0],loss:10}).concat({x:[50],loss:100}),{scales:[1]},[0]),10);
});
test('Allocation changes only after a shock and never exceeds the plan',()=>{
  const a=Array(12).fill(0),b=a.slice();b[3]=-70;
  const rule=R.policy({...model,downside:2},p,limits);
  const first=rule.schedule(null,a),second=rule.schedule(null,b);
  assert.deepEqual(first.slice(0,4),second.slice(0,4));
  assert.ok(second[4]<first[4]);
  assert.ok(second.every(x=>x>=0&&x<=.6));
});
test('Paired simulation respects a starting budget and solves the required deposit',()=>{
  const s=draws.slice(0,300);
  const x=R.compare(model,p,s,{...limits,budget:100000});
  assert.ok(x.affordable.share>=.85);
  const y=R.compare(model,p,s,{...limits,budget:x.deposit-1});
  assert.ok(y.affordable.share<.85);
  assert.equal(y.trial.share,x.trial.share);
  assert.equal(R.compare(model,{...p,delay:p.years,saved:0},s,limits).trial.required,Infinity);
});
test('Cached schedules agree with individual runs including gilt shocks, pause and taper',()=>{
  const q={...p,defensive:'gilt',flat:1,crash:40,glide:true,stop:2,expense:4000};
  const rows=draws.slice(0,8).map(row=>row.map((equity,i)=>({equity,gilt:row[i+1]||row[0]})));
  const options={schedule:R.policy(model,q,limits).schedule};
  const grouped=[],single=[];
  L.run(q,rows,false,null,undefined,{...options,balances:grouped});
  for(const row of rows)L.run(q,[row],false,null,undefined,{schedule:R.policy(model,q,limits).schedule,balances:single});
  assert.deepEqual(grouped,single);
  assert.equal(L.run(q,rows,false,null,undefined,{schedule:()=>Array(12).fill(1)}).median,L.run(q,rows).median);
});
test('Local generation recombines training text while preserving every calculated value',async()=>{
  const gen=W.train(['First day of the week @a.','Last day of the month @a.']);
  const rng=L.random(14);
  assert.ok(Array.from({length:60},()=>gen(rng)).includes('First day of the month @a.'));
  for(const [q,keys] of Object.entries({risk:['initial','cap','fall'],monthly:['target','need','deposit','fit'],goal:['base','trial'],drift:['forecast','mae','count','benchmark']})){
    const facts=Object.fromEntries(keys.map(k=>[k,'value_'+k]));
    for(let i=0;i<100;i++){
      const reply=await W.answer(q,facts,{rng});
      for(const v of Object.values(facts))assert.ok(reply.text.includes(v));
      assert.doesNotMatch(reply.text,/@/);
    }
  }
  assert.equal((await W.answer('Which stock to buy?',{})).source,'Scope');
  await assert.rejects(W.answer('risk',{}));
});
test('Browser model is opt-in, never downloaded, constrained and closed on failure',async()=>{
  let closed=0,malicious=false;
  const api={availability:async()=>'downloadable',create:async()=>({destroy(){closed++;},
    prompt:async(_,opts)=>malicious?'{"line0":"buy now"}':JSON.stringify(Object.fromEntries(Object.entries(opts.responseConstraint.properties).map(([k,v])=>[k,v.enum[0]])))})};
  const facts={base:'48%',trial:'32%'};
  assert.equal((await W.answer('goal',facts,{api})).source,'Local word model');
  assert.equal(closed,0);
  api.availability=async()=>'available';
  assert.equal((await W.answer('goal',facts,{api})).source,'On-device browser model');
  malicious=true;
  assert.doesNotMatch((await W.answer('goal',facts,{api})).text,/buy now/);
  assert.equal(closed,2);
});
