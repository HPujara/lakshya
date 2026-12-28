'use strict';
// Retrospective design. The underlying series were already inspected in development.
const L=require('../app/engine');
const allocations=[0,30,60,90,100],horizons=[1,3,5];
const gap=1,minHistory=8;
const pinball=(prediction,y,q)=>(y-prediction)*(y>=prediction?q:q-1);
function score(sorted,actual,hurdle){
  if(!sorted.length||!Number.isFinite(actual)||!Number.isFinite(hurdle))throw Error('Missing realised value or predictive sample.');
  const n=sorted.length;
  let absolute=0,pairs=0,hits=0;
  for(let i=0;i<n;i++){
    const x=sorted[i];
    if(!Number.isFinite(x)||x<sorted[i-1])throw Error('Expected sorted finite sample.');
    absolute+=Math.abs(x-actual);
    // Sum of pair distances for i > j. Avoid an n-by-n matrix.
    pairs+=(2*i-n+1)*x;
    if(x>=hurdle)hits++;
  }
  const [lo,mid,hi]=[.1,.5,.9].map(q=>L.quantile(sorted,q));
  const prob=hits/n;
  return {low:lo,mid,high:hi,prob,covered:Number(lo<=actual&&actual<=hi),width:hi-lo,
    brier:(prob-Number(actual>=hurdle))**2,crps:Math.max(0,absolute/n-pairs/n/n),
    loss10:pinball(lo,actual,.1),loss50:pinball(mid,actual,.5),loss90:pinball(hi,actual,.9)};
}
function distribution(p,paths){
  return L.run(p,paths,false,null,Math.max(1,p.years-1),{distribution:true}).finals;
}
function evaluate(history,start,configuration,n=L.paths){
  const rows=[];
  for(const equity of allocations)for(const years of horizons){
    const p={...configuration(years),equity};
    for(let i=minHistory+gap;i+years<=history.length;i++){
      const known=history.slice(0,i-gap);
      const actual=L.run(p,[history.slice(i,i+years)]).median;
      const bootstrap=distribution(p,L.sample(known,p,n));
      const contiguous=distribution(p,Array.from({length:known.length-years+1},(_,j)=>known.slice(j,j+years)));
      for(const [model,values] of [['Blocks',bootstrap],['Windows',contiguous]]){
        rows.push({equity,years,model,through:start+i-gap-1,skipped:start+i-1,from:start+i,to:start+i+years-1,
          paths:values.length,actual,hurdle:p.target,hit:Number(actual>=p.target),...score(values,actual,p.target)});
      }
    }
  }
  return rows;
}
function summary(rows){
  const out=[];
  for(const equity of allocations)for(const years of horizons)for(const model of ['Blocks','Windows']){
    const group=rows.filter(v=>v.equity===equity&&v.years===years&&v.model===model);
    if(!group.length)continue;
    const means={};
    for(const key of ['hit','prob','covered','width','brier','crps','loss10','loss50','loss90']){
      means[key]=group.reduce((a,v)=>a+v[key],0)/group.length;
    }
    let last=-Infinity,disjoint=0;
    for(const v of group)if(v.from>last){disjoint++;last=v.to;}
    out.push({equity,years,model,n:group.length,disjoint,...means});
  }
  return out;
}
module.exports={score,evaluate,summary};