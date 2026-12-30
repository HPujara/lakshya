/* Compare a lagged risk policy with the original plan on identical paths. */
(function(root){
  'use strict';
  const L=typeof module==='undefined'?root.Lab:require('./engine');
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const rms=a=>Math.sqrt(12*mean(a.map(v=>v*v)));
  // Monthly percentage returns only. No observation from the forecast period.
  function features(a){
    if(a.length!==12||a.some(v=>!Number.isFinite(v)||v<=-100))throw Error('Expected twelve monthly returns.');
    return [Math.abs(a[11]),rms(a.slice(-3)),rms(a),mean(a.slice(-3)),mean(a)];
  }
  function predict(model,x){
    return Math.max(1,model.beta.reduce((y,b,j)=>y+b*(x[j]-model.centers[j])/model.scales[j],model.bias));
  }
  function downside(rows,model,x){
    const neighbors=rows.map(r=>({loss:r.loss,d:r.x.reduce((s,v,j)=>s+((v-x[j])/model.scales[j])**2,0)}))
      .sort((a,b)=>a.d-b.d).slice(0,20);
    return L.quantile(neighbors.map(r=>r.loss).sort((a,b)=>a-b),.9);
  }
  function profile(model,p,{tolerance,reserve,budget}){
    if(!Number.isInteger(tolerance)||tolerance<1||tolerance>60||
      !Number.isInteger(reserve)||reserve<0||reserve>24||
      !Number.isInteger(budget)||budget<0||budget>L.ranges.sip[1])throw Error('Check the loss, reserve and budget limits.');
    const capacity=Math.min(1,p.years/5)*(.5+.5*Math.min(1,reserve/6));
    const limit=tolerance*capacity;
    const ceiling=Math.min(p.equity/100,limit/Math.max(1,model.downside));
    return {limit,ceiling,budget};
  }
  function policy(model,p,limits){
    const {limit,ceiling}=profile(model,p,limits);
    const initial=Math.min(ceiling,limit/predict(model,features(model.tail)));
    const paths=new Map();
    // Two adjacent sampled years completely determine a year's weights.
    function schedule(prev,current){
      if(!paths.has(prev))paths.set(prev,new Map());
      const cache=paths.get(prev);
      if(!cache.has(current)){
        const history=(prev??model.tail).slice();
        const weights=current.map(r=>{
          const w=Math.min(ceiling,limit/predict(model,features(history)));
          history.shift();history.push(r);
          return w;
        });
        cache.set(current,weights);
      }
      return cache.get(current);
    }
    return {limit,ceiling,initial,schedule};
  }
  function compare(model,p,draws,limits){
    L.validate(p);
    const rule=policy(model,p,limits);
    const run=sip=>L.run({...p,sip},draws,false,null,undefined,{schedule:rule.schedule});
    const trial=run(p.sip);
    const deposit=Math.min(limits.budget,trial.required);
    const affordable=deposit===p.sip?trial:run(deposit);
    return {trial,deposit,affordable,initial:rule.initial,ceiling:rule.ceiling,limit:rule.limit};
  }
  const api={rms,features,predict,downside,profile,policy,compare};
  if(typeof module!=='undefined')module.exports=api;
  else root.RiskPlan=api;
})(globalThis);
