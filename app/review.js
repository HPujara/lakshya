/* Shared contract for a goal-free, paired comparison. No browser or file I/O. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const age=node?require('./projection'):root.ByAge;
  const lab=node?require('./engine'):root.Lab;
  const keys=age.monthlyKeys;
  function fields(obj,allowed){
    if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))
      throw Error('Unexpected request fields.');
  }
  function snapshot(p,z){
    const total=keys.reduce((v,k)=>v+p[k],0);
    const years=z.bands.map(row=>({...row,today:row.mid/lab.scale(p,row.y)}));
    const assets=z.assets.map((row,i)=>({...row,key:keys[i],monthly:p[keys[i]],share:total?p[keys[i]]/total:0}));
    return {total,years,assets,available:z.available,locked:z.ppf.locked,gain:z.gain,missed:z.missed};
  }
  function review(data,request){
    fields(request,['version','plan','trial']);
    if(request.version!==1)throw Error('Use contract version 1.');
    fields(request.plan,Object.keys(age.defaults));
    const p={...age.defaults,...request.plan};
    age.validate(p);
    const mix=Object.hasOwn(request,'trial')?request.trial:{};
    fields(mix,keys);
    const q={...p,...mix};
    age.validate(q);
    const draws=age.paths(data,p);
    const first=age.run(p,draws);
    const same=keys.every(k=>q[k]===p[k]);
    const second=same?first:age.run(q,draws);
    const baseline=snapshot(p,first),trial=snapshot(q,second);
    const delta=baseline.years.map((a,i)=>{
      const b=trial.years[i];
      return {age:a.age,mid:b.mid-a.mid,paid:b.paid-a.paid,today:b.today-a.today};
    });
    const meta={paths:first.n,seed:lab.seed,start:data.gold.start,end:data.gold.start+data.gold.months.length-1,
      block:p.block,priceRise:p.inflation+p.extraInflation};
    return {version:1,meta,plan:p,mix:age.monthlyMix(q),baseline,trial,delta};
  }
  if(node)module.exports={review};else root.LakshyaReview={review};
})(globalThis);
