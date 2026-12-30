'use strict';
// A reproducible public example with no source market files.
const L=require('../app/engine'),Risk=require('../app/ml-policy');
const {fit}=require('./risk');
function example(){
  const rng=L.random(1739);
  const monthly=Array.from({length:20},(_,y)=>Array.from({length:12},()=>1+(rng()-.5)*(y%5?10:23)));
  const data={start:2006,monthly,sha256:'synthetic'};
  const model=fit(data),p=L.defaults,draws=L.sample(monthly,p);
  const limits={tolerance:10,reserve:6,budget:18000};
  return {model,p,draws,limits};
}
if(require.main===module){
  const {model,p,draws,limits}=example();
  const x=Risk.compare(model,p,draws,limits);
  console.log('Synthetic data only. Shares and equity weights are fractions.');
  console.table([['Original',p.equity/100,p.sip,L.run(p,draws)],['Trial',x.initial,p.sip,x.trial],
    ['Within budget',x.initial,x.deposit,x.affordable]].map(([mix,equity,sip,r])=>({mix,equity,sip,share:r.share,required:r.required})));
}
module.exports=example;
