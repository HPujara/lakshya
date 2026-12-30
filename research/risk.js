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

// Train only on Nifty through each origin. Test downside on separate manager histories.
// Cross-fund observations overlap and share common market exposures.
function transfer(data){
  const {usable}=require('../app/unit-lab');
  const a=data.monthly.flat(),results=[];
  for(const item of data.units.items.filter(x=>x.kind==='E'||x.kind==='MF')){
    const points=usable(item);
    const returns=points.slice(1).map(([,v],i)=>100*(v/points[i][1]-1));
    let n=0,hits=0;
    const rows=[];
    for(let i=12;i+12<=returns.length;i++){
      const day=points[i][0],t=12*(+day.slice(0,4)-data.start)+Number(day.slice(5,7));
      // Avoid both series having observations later than the fund's own valuation date.
      if(t<145||t>a.length+1)continue;
      const past=a.slice(0,t-1),x=features(returns.slice(i-12,i));
      const m=training(past),library=[];
      for(let j=12;j+12<=past.length;j++){
        library.push({x:features(past.slice(j-12,j)),loss:drawdown(past.slice(j,j+12))});
      }
      const limit=downside(library,m,x),loss=drawdown(returns.slice(i,i+12));
      rows.push([day,points[i+12][0],limit,loss]);
      n++;if(loss<=limit)hits++;
    }
    if(n)results.push({code:item.code,n,hits,rows});
  }
  return results;
}
module.exports={fit,training,drawdown,monitor,transfer};
