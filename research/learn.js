'use strict';
const {mean,sd,dot}=require('./panel');
const {random}=require('../app/engine');
function scale(X){
  const cols=X[0].map((_,j)=>X.map(x=>x[j])),centers=cols.map(mean),scales=cols.map(c=>sd(c)||1);
  const transform=x=>x.map((v,j)=>(v-centers[j])/scales[j]);
  return {centers,scales,transform,Z:X.map(transform)};
}
function linear(X,y,penalty){
  const {centers,scales,transform,Z}=scale(X),bias=mean(y);
  const columns=centers.map((_,j)=>Z.map(x=>x[j]));
  const mat=columns.map((a,i)=>[...columns.map((b,j)=>dot(a,b)+(i===j?penalty:0)),dot(a,y.map(v=>v-bias))]);
  for(let j=0;j<mat.length;j++){
    const pivot=mat[j][j];
    if(Math.abs(pivot)<1e-10){mat[j].fill(0);continue;}
    mat[j]=mat[j].map(x=>x/pivot);
    for(let i=0;i<mat.length;i++){
      if(i===j)continue;
      const mult=mat[i][j];
      for(let k=j;k<=mat.length;k++)mat[i][k]-=mult*mat[j][k];
    }
  }
  const beta=mat.map(r=>r.at(-1));
  return {centers,scales,bias,beta,predict:x=>bias+dot(beta,transform(x))};
}
function tune(train){
  const grid=[1,10,100,500];
  const errors=grid.map(lambda=>{
    const error=[];
    for(const left of [24,12]){
      const part=train.slice(0,-left),fit=linear(part.map(r=>r.x),part.map(r=>r.y),lambda);
      for(const r of train.slice(-left).slice(0,12))error.push(Math.abs(Math.exp(fit.predict(r.x))-r.actual));
    }
    return mean(error);
  });
  return grid[errors.indexOf(Math.min(...errors))];
}
function lasso(X,y){
  const {Z,transform}=scale(X),b=mean(y),res=y.map(v=>v-b),w=X[0].map(()=>0);
  for(let n=0;n<90;n++)for(let j=0;j<w.length;j++){
    let v=0;
    for(let i=0;i<Z.length;i++)v+=Z[i][j]*res[i];
    const raw=w[j]+v/y.length,next=Math.sign(raw)*Math.max(0,Math.abs(raw)-.025);
    for(let i=0;i<Z.length;i++)res[i]-=(next-w[j])*Z[i][j];
    w[j]=next;
  }
  return x=>b+dot(w,transform(x));
}
const sigmoid=x=>1/(1+Math.exp(-x));
function logistic(X,y){
  const {Z,transform}=scale(X),w=X[0].map(()=>0);
  let b=0;
  for(let n=0;n<150;n++){
    const g=w.map(v=>.08*v);
    let db=0;
    Z.forEach((x,i)=>{
      const e=(sigmoid(b+dot(x,w))-y[i])/Z.length;
      db+=e;for(let j=0;j<x.length;j++)g[j]+=e*x[j];
    });
    b-=.45*db;
    for(let j=0;j<w.length;j++)w[j]-=.45*g[j];
  }
  return x=>sigmoid(b+dot(w,transform(x)));
}
function tree(X,y,ids,depth,rng){
  const mu=mean(ids.map(i=>y[i]));
  if(!depth||ids.length<16)return ()=>mu;
  const all=X[0].map((_,j)=>j),cols=[];
  while(all.length&&(!rng||cols.length<4))cols.push(all.splice(rng?Math.floor(rng()*all.length):0,1)[0]);
  let best=0,cut,key;
  for(const j of cols){
    const sorted=ids.slice().sort((a,b)=>X[a][j]-X[b][j]);
    let partial=0;
    for(let k=1;k<=sorted.length-8;k++){
      partial+=y[sorted[k-1]]-mu;
      if(k<8||X[sorted[k-1]][j]===X[sorted[k]][j])continue;
      const improvement=partial**2*(1/k+1/(ids.length-k));
      if(improvement>best){best=improvement;key=j;cut=X[sorted[k-1]][j];}
    }
  }
  if(!best)return ()=>mu;
  const a=tree(X,y,ids.filter(i=>X[i][key]<=cut),depth-1,rng);
  const b=tree(X,y,ids.filter(i=>X[i][key]>cut),depth-1,rng);
  return x=>x[key]<=cut?a(x):b(x);
}
function ensemble(X,y){
  const rng=random(7243);
  const forest=Array.from({length:48},()=>tree(X,y,y.map(()=>Math.floor(rng()*y.length)),4,rng));
  const bias=mean(y),residual=y.map(v=>v-bias),boost=[];
  for(let n=0;n<30;n++){
    const model=tree(X,residual,y.map((_,i)=>i),2,null);
    boost.push(model);
    X.forEach((x,i)=>residual[i]-=.06*model(x));
  }
  return {forest:x=>mean(forest.map(f=>f(x))),boost:x=>boost.reduce((s,f)=>s+.06*f(x),bias)};
}
// Random isolation depth is a diagnostic, never a forecast or a filter on the labels.
function isolation(X){
  const rng=random(9021);
  const correction=n=>n<2?0:n===2?1:2*(Math.log(n-1)+.5772156649)-(2*(n-1)/n);
  function branch(rows,d){
    if(rows.length<2||d===7)return ()=>d+correction(rows.length);
    const candidates=rows[0].map((_,i)=>i).filter(j=>rows.some(r=>r[j]!==rows[0][j]));
    if(!candidates.length)return ()=>d+correction(rows.length);
    const j=candidates[Math.floor(rng()*candidates.length)],v=rows.map(r=>r[j]);
    const cut=Math.min(...v)+rng()*(Math.max(...v)-Math.min(...v));
    const left=branch(rows.filter(r=>r[j]<=cut),d+1),right=branch(rows.filter(r=>r[j]>cut),d+1);
    return x=>x[j]<=cut?left(x):right(x);
  }
  const trees=Array.from({length:48},()=>branch(X,0));
  return x=>2**(-mean(trees.map(t=>t(x)))/correction(X.length));
}
module.exports={linear,tune,lasso,logistic,ensemble,isolation};
