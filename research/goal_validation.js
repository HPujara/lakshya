'use strict';
// No fitting on future returns. This is a retrospective test of a fixed example.
const fs=require('node:fs');
const path=require('node:path');
const L=require('../app/engine');
const warmup=8;
const horizons=[1,3,5];
function configuration(years){
  // Terminal hurdle for matching 8% effective annual growth on the same deposits.
  const f=1.08**(1/12);
  let amount=100000;
  for(let i=0;i<12*years;i++)amount=amount*f+5000;
  return {...L.defaults,years,defensive:'gilt',saved:100000,sip:5000,step:0,fee:0,
    target:Math.round(amount),inflation:0,equity:60,block:2,glide:false};
}
function evaluate(history,start,n=L.paths){
  const rows=[];
  for(const years of horizons){
    const p=configuration(years);
    for(let i=warmup;i+years<=history.length;i++){
      const known=history.slice(0,i);
      const z=L.run(p,L.sample(known,p,n));
      const previous=L.replay(p,known,start);
      const baseline=previous.reduce((s,x)=>s+x.hit,0)/previous.length;
      const actual=L.run(p,[history.slice(i,i+years)]);
      rows.push({years,trainedThrough:start+i-1,start:start+i,end:start+i+years-1,
        target:p.target,low:z.low,mid:z.median,high:z.high,realised:actual.median,
        covered:Number(actual.median>=z.low && actual.median<=z.high),
        predicted:z.share,baseline,hit:actual.hits,
        brier:(actual.hits-z.share)**2,baselineBrier:(actual.hits-baseline)**2});
    }
  }
  return rows;
}
function summary(rows){
  return horizons.map(years=>{
    const group=rows.filter(x=>x.years===years);
    const avg=key=>group.reduce((s,x)=>s+x[key],0)/group.length;
    const covered=group.reduce((s,x)=>s+x.covered,0);
    let last=-Infinity,independent=0;
    for(const x of group)if(x.start>last){independent++;last=x.end;}
    return {years,n:group.length,nonOverlapping:independent,covered,coverage:avg('covered'),
      brier:avg('brier'),baselineBrier:avg('baselineBrier'),meanPrediction:avg('predicted'),hitRate:avg('hit')};
  });
}
if(require.main===module){
  require('../data/series.js');
  const data=globalThis.LAKSHYA_DATA;
  const rows=evaluate(L.history(data,configuration(1)),data.gilt.start);
  const audit=require('./benchmark');
  const trials=audit.evaluate(L.history(data,configuration(1)),data.gilt.start,configuration);
  const benchmark={trials,summary:audit.summary(trials)};
  const study=require('./study').build();
  const stability=require('./stability').stability(data);
  const alternatives=require('./alternatives').compare(data);
  const risk=require('./risk').fit(data);
  risk.transfer=require('./risk').transfer(data);
  const result={risk,rows,summary:summary(rows),equityHash:data.sha256,giltHash:data.gilt.hash,benchmark,study,stability,alternatives};
  const details=[Object.keys(trials[0]),...trials.map(x=>Object.values(x))].map(row=>row.join(',')).join('\n');
  fs.writeFileSync(path.join(__dirname,'../data/local/mix-benchmark.csv'),details+'\n');
  console.log('Tested',trials.length/2,'paired cases across',benchmark.summary.length/2,'mix and horizon combinations.');
  const csv=[Object.keys(rows[0]),...rows.map(x=>Object.values(x))].map(row=>row.join(',')).join('\n');
  fs.writeFileSync(path.join(__dirname,'../data/local/goal-validation.csv'),csv+'\n');
  fs.writeFileSync(path.join(__dirname,'../data/validation.js'),'globalThis.GOAL_VALIDATION = '+JSON.stringify(result)+';\n');
  console.table(result.summary);
}
module.exports={evaluate,configuration,summary};