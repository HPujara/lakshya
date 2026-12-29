'use strict';
const {mean,sd}=require('./panel');
// Grid quasi-likelihood fits on past monthly equity returns. The annualised
// conditional standard deviation is a proxy for next month's daily realised risk.
function varianceFilter(returns,kind){
  const base=mean(returns.map(r=>r*r));
  function update(v,r,a,b,g){
    if(kind==='EGARCH'){
      const z=r/Math.sqrt(v);
      const log=(1-b)*Math.log(base)+b*Math.log(v)+a*(Math.abs(z)-Math.sqrt(2/Math.PI))+g*z;
      return Math.exp(Math.max(-12,Math.min(14,log)));
    }
    return base*(1-a-b-g/2)+b*v+(a+(r<0?g:0))*r*r;
  }
  let best=Infinity,chosen;
  const exp=kind==='EGARCH';
  for(const a of exp?[.08,.2,.35]:[.04,.1,.18])for(const b of [.55,.75,.9]){
    for(const g of exp?[-.15,-.05,0]:kind==='GJR-GARCH'?[.04,.12]:[0]){
      if(!exp&&a+b+g/2>=1)continue;
      let loss=0,v=base;
      for(const r of returns){loss+=Math.log(v)+r*r/v;v=update(v,r,a,b,g);}
      if(loss<best){best=loss;chosen=[a,b,g];}
    }
  }
  return series=>{
    let v=base;
    for(const r of series)v=update(v,r,...chosen);
    return Math.sqrt(12*v);
  };
}
// Two Gaussian regimes. Scaled forward and backward messages are used only in
// parameter estimation. A forecast filters the prefix without future smoothing.
function hmm(y){
  const m=mean(y),s=sd(y);
  let means=[m-s/2,m+s/2],vars=[s*s,s*s],stay=[.85,.85];
  function emission(x,k){return Math.exp(-.5*(x-means[k])**2/vars[k])/Math.sqrt(vars[k]);}
  const step=u=>u*stay[0]+(1-u)*(1-stay[1]);
  function forward(series){
    let u=.5;
    return series.map(x=>{
      const a=u*emission(x,0),b=(1-u)*emission(x,1),post=a/(a+b);
      u=step(post);return post;
    });
  }
  for(let epoch=0;epoch<18;epoch++){
    const f=forward(y),w=[],counts=[[.01,.01],[.01,.01]];
    let back=[1,1];
    for(let t=y.length-1;t>=0;t--){
      const mass=f[t]*back[0]+(1-f[t])*back[1];
      w[t]=f[t]*back[0]/mass;
      if(!t)break;
      const weights=back.map((v,j)=>v*emission(y[t],j));
      const pair=[0,1].map(k=>weights.map((v,j)=>v*(j===k?stay[k]:1-stay[k])));
      back=pair.map(([a,b])=>a+b);
      const scale=back[0]*f[t-1]+back[1]*(1-f[t-1]);
      for(let k=0;k<2;k++)for(let j=0;j<2;j++)counts[k][j]+=pair[k][j]*(k?1-f[t-1]:f[t-1])/scale;
      back=back.map(v=>v/scale);
    }
    for(let k=0;k<2;k++){
      stay[k]=counts[k][k]/(counts[k][0]+counts[k][1]);
      const weighted=fn=>y.reduce((a,v,i)=>a+fn(v)*(k?1-w[i]:w[i]),0);
      const total=weighted(()=>1);
      means[k]=weighted(v=>v)/total;
      vars[k]=Math.max(.005,weighted(v=>(v-means[k])**2)/total);
    }
  }
  return series=>{const u=step(forward(series).at(-1));return Math.exp(u*means[0]+(1-u)*means[1]);};
}
function economic(train,linear){
  const series=train.map(r=>r.y);
  const models={'ARIMA(1,0,0)':linear(train.map(r=>[r.x[0]]),series,0)};
  // First equation of a VAR(1). Regressors are identical across equations.
  const state=r=>[r.x[0],r.x[3]];
  const vector=linear(train.map(state),series,0);
  const regime=hmm(series);
  const filters=['GARCH','GJR-GARCH','EGARCH'].map(k=>[k,varianceFilter(train.map(r=>r.x[3]),k)]);
  return (r,past)=>({
    'ARIMA(1,0,0)':Math.exp(models['ARIMA(1,0,0)'].predict([r.x[0]])),
    'VAR(1)':Math.exp(vector.predict(state(r))),
    'Two-state HMM':regime(past.map(v=>v.y)),
    ...Object.fromEntries(filters.map(([key,model])=>[key,model([...past,r].map(v=>v.x[3]))]))
  });
}
module.exports={varianceFilter,hmm,economic};
