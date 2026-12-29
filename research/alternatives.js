'use strict';
const A=require('../app/projection'),L=require('../app/engine'),I=require('../app/income');
const {mean,sd}=require('./panel');
const assets=['equity','gold','gilt'];
function regimes(draws){
  const vol=draws.equity.map(r=>sd(r));
  const cutoff=vol.slice().sort((a,b)=>a-b)[Math.floor(vol.length/2)];
  const states=vol.map(v=>Number(v>=cutoff));
  const groups=[[],[]],pairs=[[1,1],[1,1]];
  states.forEach((s,i)=>{
    groups[s].push(i);
    if(i)pairs[states[i-1]][s]++;
  });
  if(groups.some(g=>!g.length))throw Error('Two distinct regimes are required.');
  return {cutoff,groups,high:pairs.map(([a,b])=>b/(a+b))};
}
function alternate(data,kind,n,seed,width=60){
  const draws=A.paths(data,A.defaults,n,seed);
  if(width===40){
    const raw=draws.equity.map((equity,i)=>({equity,gilt:draws.gilt[i],index:i}));
    draws.sample=L.sample(raw,L.defaults,n,seed).map(row=>Uint16Array.from(row,r=>r.index));
  }
  if(kind==='blocks')return draws;
  const rng=L.random(seed+203);
  if(kind==='regime'){
    const {groups,high}=regimes(draws);
    for(const row of draws.sample){
      let prob=groups[1].length/draws.equity.length;
      for(let j=0;j<row.length;j++){
        const state=Number(rng()<prob),group=groups[state];
        row[j]=group[Math.floor(rng()*group.length)];
        prob=high[state];
      }
    }
  }else if(kind==='tails'){
    const m=draws.equity.length,scale=[.85,Math.sqrt((1-.9*.85**2)/.1)];
    for(const key of assets){
      const logs=draws[key].map(y=>y.map(v=>Math.log1p(v/100)));
      const center=mean(logs.flat());
      draws[key]=scale.flatMap(s=>logs.map(y=>y.map(v=>100*Math.expm1(center+s*(v-center)))));
    }
    for(const row of draws.sample)for(let j=0;j<row.length;j++)if(rng()<.1)row[j]+=m;
  }else throw Error('Unknown sampler.');
  return draws;
}
function moments(draws,years){
  const freq=draws.equity.map(()=>0);
  for(const row of draws.sample)for(let i=0;i<years;i++)freq[row[i]]++;
  const values=assets.map(k=>draws[k].flat()),mass=Array.from(freq).flatMap(w=>Array(12).fill(w));
  const total=mass.reduce((a,b)=>a+b);
  const avg=fn=>mass.reduce((s,w,i)=>s+fn(i)*w,0)/total;
  const z=values.map(a=>{const mu=avg(i=>a[i]),dev=Math.sqrt(avg(i=>(a[i]-mu)**2));return a.map(v=>(v-mu)/dev);});
  const mu=avg(i=>values[0][i]);
  return {mean:mu,sd:Math.sqrt(avg(i=>(values[0][i]-mu)**2)),excess:avg(i=>z[0][i]**4)-3,
    gold:avg(i=>z[0][i]*z[1][i]),gilt:avg(i=>z[0][i]*z[2][i])};
}
function compare(data,n=4000){
  const p={...A.defaults,cash:0,gilt:4000};
  const source=A.paths(data,p,1);
  const empirical=moments({...source,sample:[source.equity.map((_,i)=>i)]},source.equity.length);
  const models=['blocks','regime','tails'].map(kind=>{
    const draws=alternate(data,kind,n,L.seed),z=A.run(p,draws,false);
    const config=I.defaults.retire;
    const sample=alternate(data,kind,n,I.seed,40);
    const years=sample.equity.map((equity,j)=>({equity,gilt:sample.gilt[j]}));
    const paths=sample.sample.map(a=>Array.from(a,i=>years[i]));
    const r=I.run(config,paths,null,{trace:false});
    return {kind,low:z.low,median:z.mid,high:z.high,coverage:r.share,miss:r.firstMiss,...moments(draws,z.years)};
  });
  return {models,empirical,transition:regimes(source).high,n};
}
module.exports={regimes,alternate,moments,compare};
