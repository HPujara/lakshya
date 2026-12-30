'use strict';
const {linear}=require('./learn');
const {mean}=require('./panel');
const {rms,features,predict,downside}=require('../app/ml-policy');
function drawdown(a){
  let balance=1,peak=1,loss=0;
  for(const r of a){
    balance*=1+r/100;
    peak=Math.max(peak,balance);
    loss=Math.max(loss,100*(1-balance/peak));
  }
  return loss;
}
function training(a){
  const rows=[];
  for(let i=12;i+3<=a.length;i++){
    const x=features(a.slice(i-12,i));
    rows.push({x,y:rms(a.slice(i,i+3)),loss:i+12<=a.length?drawdown(a.slice(i,i+12)):null});
  }
  const {centers,scales,beta,bias}=linear(rows.map(r=>r.x),rows.map(r=>r.y),20);
  const model={centers,scales,beta,bias};
  const tail=a.slice(-12),x=features(tail),complete=rows.filter(r=>r.loss!==null);
  return {...model,tail,n:rows.length,neighbors:complete.length,forecast:predict(model,x),
    downside:downside(complete,model,x),outside:x.some((v,j)=>Math.abs(v-centers[j])>3*scales[j])};
}
function monitor(errors){
  const recent=mean(errors.slice(-12)),reference=mean(errors.slice(0,-12));
  return {recent,reference,alert:recent>1.5*reference};
}
function fit(data){
  const a=data.monthly.flat();
  if(a.length<120||data.monthly.some(year=>year.length!==12)||a.some(v=>!Number.isFinite(v)||v<=-100))
    throw Error('Risk training needs ten complete years.');
  const errors=[],baseline=[],losses=[];
  // Refit on each historical prefix. Exclude unfinished labels at both horizons.
  for(let t=a.length-96;t+3<=a.length;t++){
    const m=training(a.slice(0,t)),actual=rms(a.slice(t,t+3));
    errors.push(Math.abs(m.forecast-actual));
    baseline.push(Math.abs(rms(m.tail)-actual));
    if(t+12<=a.length)losses.push(Number(drawdown(a.slice(t,t+12))<=m.downside+1e-10));
  }
  return {...training(a),through:data.start+data.monthly.length-1,hash:data.sha256,
    check:{n:errors.length,mae:mean(errors),baseline:mean(baseline),coverage:mean(losses),
      windows:losses.length,...monitor(errors)}};
}
module.exports={fit,training,drawdown,monitor};
