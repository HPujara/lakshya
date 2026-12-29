'use strict';
const P=require('./panel'),ML=require('./learn'),S=require('./sequence');
const {mean,sum,sd}=P,{economic}=require('./econometrics');
const {random}=require('../app/engine');
const quantile=(sorted,p)=>sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];
const error=(a,b)=>Math.abs(a-b);
function interval(values){
  const rng=random(4039),all=[];
  for(let i=0;i<1000;i++){
    let total=0;
    for(let k=0;k<values.length;k+=6){
      const j=Math.floor(rng()*values.length);
      for(let t=0;t<6;t++)total+=values[(j+t)%values.length];
    }
    all.push(total/values.length);
  }
  all.sort((a,b)=>a-b);
  return [quantile(all,.025),quantile(all,.975)];
}
function band(center,residuals,actual){
  const samples=residuals.map(v=>Math.exp(Math.log(center)+v)).sort((a,b)=>a-b);
  const lo=quantile(samples,.1),hi=quantile(samples,.9);
  const loss=(q,p)=>(actual-q)*(p-Number(actual<q));
  const crps=mean(samples.map((s,i)=>Math.abs(s-actual)-(2*i+1-samples.length)*s/samples.length));
  return {lo,hi,covered:Number(actual>=lo&&actual<=hi),width:hi-lo,pinball:(loss(lo,.1)+loss(hi,.9))/2,crps};
}
function fit(train){
  const X=train.map(r=>r.x),y=train.map(r=>r.y),events=train.map(r=>Number(r.actual>20));
  const lambda=ML.tune(train),ridge=ML.linear(X,y,lambda);
  const ordinary=ML.linear(X,y,0),sparse=ML.lasso(X,y),models=ML.ensemble(X,y);
  const probability=ML.logistic(X,events),iso=ML.isolation(X),auto=S.reconstruction(train);
  const lag=ML.linear(train.map(r=>r.seq),y,10),economy=economic(train,ML.linear);
  const neural=['CNN','GRU','LSTM'].map(kind=>[kind,S.seeds.map(seed=>S.train(kind,train,seed)),S.seeds.map(seed=>S.train(kind,train,seed,true))]);
  const explanation={lambda,partial:X[0].map((_,j)=>mean(X.map(x=>Math.exp(ridge.predict(x)-ridge.beta[j]*(x[j]-ridge.centers[j])/ridge.scales[j])))),bias:ridge.bias,beta:ridge.beta,centers:ridge.centers,scales:ridge.scales,
    min:X[0].map((_,j)=>Math.min(...X.map(x=>x[j]))),max:X[0].map((_,j)=>Math.max(...X.map(x=>x[j])))};
  const base=mean(events);
  function forecast(r,past){
    const {x}=r;
    const predictions={'Last month':Math.exp(x[0]),'12m mean':mean(r.seq.map(Math.exp)),...economy(r,past),
      Linear:Math.exp(ordinary.predict(x)),Ridge:Math.exp(ridge.predict(x)),Lasso:Math.exp(sparse(x)),
      'Random forest':Math.exp(models.forest(x)),'Boosted trees':Math.exp(models.boost(x)),
      'Lag ridge':Math.exp(lag.predict(r.seq))};
    const seeds={};
    for(const [kind,full,masked] of neural){
      seeds[kind]=full.map(f=>f(r));
      predictions[kind]=mean(seeds[kind]);
      predictions[kind+' last only']=mean(masked.map(f=>f(r)));
    }
    const contributions=x.map((v,j)=>ridge.beta[j]*(v-ridge.centers[j])/ridge.scales[j]);
    return {predictions,seeds,contributions,prob:probability(x),base,anomaly:iso(x),reconstruction:auto(r)};
  }
  return {forecast,explanation};
}
function walk(panel){
  const rows=[],years=[],residuals=[];
  // Seed the band with forecasts made in 2016 and 2017, each using earlier labels only.
  for(let i=84;i<panel.length;i+=12){
    const train=panel.slice(0,i);
    if(i<108){
      const model=ML.linear(train.map(r=>r.x),train.map(r=>r.y),ML.tune(train));
      for(const r of panel.slice(i,i+12))residuals.push(r.y-model.predict(r.x));
      continue;
    }
    const {forecast,explanation}=fit(train);
    const year=panel[i].month.slice(0,4);
    years.push({year,n:i,...explanation});
    for(let t=i;t<Math.min(i+12,panel.length);t++){
      const r=panel[t],result=forecast(r,panel.slice(0,t)),center=result.predictions.Ridge;
      const range=band(center,residuals,r.actual);
      const event=Number(r.actual>20);
      rows.push({month:r.month,through:r.through,released:r.released,x:r.x,actual:r.actual,...result,...range,
        event,brier:(result.prob-event)**2,baseBrier:(result.base-event)**2});
      residuals.push(r.y-Math.log(center));
    }
  }
  return {rows,years};
}
// Enumerate signs on whole-year blocks. Descriptive sensitivity only:
 // independence and sign symmetry of the eight annual differences are unverified.
function signCheck(annual){
  const observed=Math.abs(sum(annual));
  let extreme=0;
  for(let mask=0;mask<2**annual.length;mask++){
    const signed=sum(annual.map((x,i)=>mask&(1<<i)?x:-x));
    if(Math.abs(signed)+1e-10>=observed)extreme++;
  }
  return extreme/2**annual.length;
}
function summarize(rows){
  const scores=Object.keys(rows[0].predictions).map(name=>{
    const errors=rows.map(r=>error(r.predictions[name],r.actual));
    const diffs=errors.map((v,i)=>v-error(rows[i].predictions['Last month'],rows[i].actual));
    const annual=Array.from({length:rows.length/12},(_,i)=>mean(errors.slice(i*12,i*12+12)));
    const [lo,hi]=interval(diffs);
    const seeds=rows[0].seeds[name]?S.seeds.map((_,i)=>mean(rows.map(r=>error(r.seeds[name][i],r.actual)))):[];
    const signFraction=signCheck(annual.map((_,i)=>mean(diffs.slice(12*i,12*i+12))));
    return {name,signFraction,mae:mean(errors),bias:mean(rows.map(r=>r.predictions[name]-r.actual)),diff:mean(diffs),lo,hi,annual,seeds};
  }).sort((a,b)=>a.mae-b.mae);
  const calibration=[0,.1,.25,.5,.75].map((from,i)=>{
    const until=[.1,.25,.5,.75,1][i],subset=rows.filter(r=>r.prob>=from&&(r.prob<until||until===1));
    return {from,until,n:subset.length,pred:subset.length?mean(subset.map(r=>r.prob)):null,actual:subset.length?mean(subset.map(r=>r.event)):null};
  });
  const metrics=Object.fromEntries(['width','pinball','crps','covered','brier','baseBrier','event'].map(k=>[k,mean(rows.map(r=>r[k]))]));
  // Within-year retrospective permutation diagnostic. Shuffled features never enter the forecasts.
  const importance=P.names.map((name,j)=>{
    const deltas=[],rng=random(8123+j);
    for(let run=0;run<30;run++){
      let delta=0;
      for(let i=0;i<rows.length;i+=12){
        const group=rows.slice(i,i+12),shuffled=group.map(r=>r.contributions[j]);
        for(let k=shuffled.length-1;k>0;k--){
          const at=Math.floor(rng()*(k+1));
          [shuffled[k],shuffled[at]]=[shuffled[at],shuffled[k]];
        }
        group.forEach((r,t)=>{
          const q=r.predictions.Ridge;
          delta+=error(q*Math.exp(shuffled[t]-r.contributions[j]),r.actual)-error(q,r.actual);
        });
      }
      deltas.push(delta/rows.length);
    }
    return {name,delta:mean(deltas),abs:mean(rows.map(r=>Math.abs(r.contributions[j])))};
  });
  return {scores,calibration,metrics,importance};
}
function build(input=P.read()){
  const panel=P.features(input.rows,input.releases);
  const risk=P.risk(input.rows);
  const {rows,years}=walk(panel);
  if(rows.length!==96||years.length!==8)throw Error('Incomplete walk-forward study');
  const report={risk,rows,years,names:P.names,seeds:S.seeds,...summarize(rows)};
  JSON.stringify(report,(_,v)=>{
    if(typeof v==='number'&&!Number.isFinite(v))throw Error('Non-finite study output');
    return v;
  });
  return report;
}
if(require.main===module){
  const z=build();console.table(z.scores.map(({name,mae,lo,hi})=>({name,mae,lo,hi})));console.log(z.metrics);
}
module.exports={build,fit,walk,band,interval,summarize,signCheck};
