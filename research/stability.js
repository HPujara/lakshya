'use strict';
const L=require('../app/engine'),A=require('../app/projection'),I=require('../app/income');
const counts=[500,1000,4000,8000];
const metrics=['joint','wealth','coverage','miss'];
function summarize(rows){
  return counts.map(n=>{
    const group=rows.filter(r=>r.n===n);
    const stats={};
    for(const key of metrics){
      const valid=group.filter(r=>r[key]!==null),v=valid.map(r=>r[key]);
      const changes=valid.flatMap(r=>{
        const ref=rows.find(x=>x.seed===r.seed&&x.n===8000);
        return ref[key]===null?[]:[Math.abs(r[key]-ref[key])];
      });
      const low=v.length?Math.min(...v):null,high=v.length?Math.max(...v):null;
      const spread=v.length?high-low:null;
      const limit=key==='wealth'?.05*v.reduce((x,y)=>x+y,0)/v.length:key==='miss'?3:.02;
      stats[key]={low,high,spread,change:changes.length?Math.max(...changes):null,
        flagged:v.length!==group.length||spread>limit};
    }
    return {n,stats};
  });
}
function stability(data){
  const rows=[],p=L.defaults,r=I.defaults.retire,s={target:500000,years:8,saved:100000};
  for(let k=0;k<8;k++){
    const seed=L.seed+104729*k,retireSeed=I.seed+104729*k;
    const paths=L.sample(L.history(data,p),p,8000,seed);
    const age=A.paths(data,A.defaults,8000,seed);
    const paired=L.sample(L.history(data,p,true),p,8000,retireSeed);
    for(const n of counts){
      const family=L.family(p,s,paths.slice(0,n),Math.round(.7*p.sip));
      const wealth=A.run(A.defaults,{...age,sample:age.sample.slice(0,n)},false);
      const retirement=I.run(r,paired.slice(0,n),null,{trace:false});
      rows.push({seed,retireSeed,n,joint:family.both/n,wealth:wealth.median,coverage:retirement.share,miss:retirement.firstMiss});
    }
  }
  return {rows,summary:summarize(rows)};
}
module.exports={counts,metrics,stability,summarize};
if(require.main===module){
  require('../data/series');
  const z=stability(globalThis.LAKSHYA_DATA);
  console.table(z.summary.map(r=>({n:r.n,...Object.fromEntries(metrics.map(k=>[k,r.stats[k].spread]))})));
  console.log(z.rows[2]);
}
