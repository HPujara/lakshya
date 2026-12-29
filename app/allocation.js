/* Constrained, three-asset comparisons. All financial inputs are illustrative. */
(function(root){
  'use strict';
  const L=typeof module==='undefined'?root.Lab:require('./engine');
  const defaults={maxEq:80,maxGold:30,minGilt:10,holding:500000,currentEq:70,currentGold:20,contribution:50000,
    gainEq:40,gainGold:20,gainGilt:5,levy:15,taxBudget:2000};
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const mean=a=>sum(a)/a.length;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const mix=(e,g)=>[e/100,g/100,(100-e-g)/100];
  function grid(c){
    for(const k of ['maxEq','maxGold','minGilt'])if(!Number.isInteger(c[k])||c[k]%5||c[k]<0||c[k]>100)
      throw Error('Use 5% steps between 0% and 100% for allocation limits.');
    const choices=[];
    for(let e=0;e<=c.maxEq;e+=5)for(let g=0;g<=c.maxGold&&g+e+c.minGilt<=100;g+=5)choices.push(mix(e,g));
    return choices;
  }
  function history(data){
    const years=L.history(data,{...L.defaults,defensive:'gilt'},true);
    if(data.gilt.start!==2008||data.gold.start!==2008||years.length!==18||data.gold.months.length!==years.length)throw Error('Expected 18 paired years.');
    return years.map((r,i)=>{
      const months=r.equity.map((v,j)=>[v,data.gold.months[i][j],r.gilt[j]]);
      if(months.length!==12||months.some(x=>x.some(v=>!Number.isFinite(v)||v<=-100)))throw Error('Incomplete allocation history.');
      return {...r,months,index:i};
    });
  }
  function market(years){
    const returns=years.flatMap(y=>y.months);
    const mu=[0,1,2].map(j=>mean(returns.map(r=>r[j])));
    const cov=mu.map((a,j)=>mu.map((b,k)=>mean(returns.map(r=>(r[j]-a)*(r[k]-b)))));
    return {returns,mu,cov};
  }
  function stats(w,m){
    const exposure=m.cov.map(row=>dot(row,w));
    const variance=Math.max(0,dot(w,exposure)),sigma=Math.sqrt(variance);
    const contributions=exposure.map((v,i)=>variance?w[i]*v/variance:0);
    const individual=m.cov.map((row,i)=>Math.sqrt(Math.max(0,row[i])));
    const losses=m.returns.map(r=>-dot(r,w)).sort((a,b)=>b-a);
    const mass=losses.length/20,n=Math.floor(mass);
    const cvar=(sum(losses.slice(0,n))+(mass-n)*(losses[n]||0))/mass;
    return {annual:12*dot(w,m.mu),vol:Math.sqrt(12)*sigma,cvar,contributions,
      parity:sum(contributions.map(v=>(v-1/3)**2)),diversification:sigma?dot(w,individual)/sigma:0};
  }
  function scenarios(years,p,n){
    const draws=L.sample(years,{...p,history:'full',defensive:'gilt'},n,L.seed);
    return draws.map(path=>Uint8Array.from(path,y=>y.index));
  }
  function weights(w,p,i,glide){
    if(!glide||w[0]<=.2||p.years===1)return w;
    const e=.2+(w[0]-.2)*Math.min(1,(p.years-i-1)/Math.min(5,p.years-1));
    return [e,w[1],1-w[1]-e];
  }
  function goal(w,p,years,paths,glide=false,detail=false){
    const fee=(1-p.fee/100)**(1/12),target=p.target*L.scale(p,p.years);
    const factors=Array.from({length:p.years},(_,i)=>{
      const a=weights(w,p,i,glide);
      const sip=i<p.delay?0:p.sip*(1+p.step/100)**(i-p.delay);
      return years.map(year=>{
        let growth=1,deposits=0;
        for(let j=0;j<12;j++){
          const r=year.months[j];
          const eq=p.crash&&i+1===Math.max(1,p.years-1)?(j?0:-p.crash):i<p.flat?0:r[0];
          const f=(1+(a[0]*eq+a[1]*r[1]+a[2]*r[2])/100)*fee;
          growth*=f;deposits=deposits*f+(i+1===p.shockYear&&j<p.stop?0:sip);
        }
        return {growth,deposits};
      });
    });
    let hits=0;
    const balances=[];
    for(const path of paths){
      let balance=p.saved,miss=false;
      for(let i=0;i<p.years;i++){
        const f=factors[i][path[i]];
        balance=balance*f.growth+f.deposits;
        if(p.expense&&i+1===p.shockYear){
          if(balance+1e-7<p.expense)miss=true;
          balance=Math.max(0,balance-p.expense);
        }
      }
      if(!miss&&balance+1e-7>=target)hits++;
      if(detail)balances.push(balance);
    }
    if(!detail)return hits/paths.length;
    balances.sort((a,b)=>a-b);
    return {share:hits/paths.length,median:L.quantile(balances,.5),low:L.quantile(balances,.1)};
  }
  function compare(data,p,limits,n=L.paths){
    L.validate(p);
    const historyRows=history(data),training=historyRows.slice(0,10);
    const train=market(training),later=market(historyRows.slice(10));
    const paths=scenarios(training,p,n),all=scenarios(historyRows,p,n);
    const points=grid(limits).map(w=>({w,...stats(w,train),share:goal(w,p,training,paths)}));
    points.sort((a,b)=>a.vol-b.vol||b.annual-a.annual);
    let highest=-Infinity;
    const frontier=points.filter(r=>{
      if(r.annual<=highest+1e-9)return false;
      highest=r.annual;return true;
    });
    const best=fn=>points.reduce((a,b)=>fn(b)<fn(a)?b:a);
    const winners=[['Minimum variance',points[0]],['Risk parity',best(x=>x.parity)],
      ['Max diversification',best(x=>-x.diversification)],['Minimum CVaR',best(x=>x.cvar)],
      ['Goal coverage',best(x=>-x.share)]];
    const evaluate=(point,glide=false)=>goal(point.w,p,historyRows,all,glide,true);
    const methods=winners.map(([name,x])=>({name,...x,later:stats(x.w,later),level:evaluate(x),glide:evaluate(x,true)}));
    return {methods,points,frontier,n};
  }
  // Tax is funded externally. Allocate fresh cash before selling and use a
  // single fraction of the remaining trade to satisfy the chosen levy budget.
  function rebalance(c,w){
    for(const k of ['holding','contribution'])if(!Number.isInteger(c[k])||c[k]<0||c[k]>1e9)throw Error('Check portfolio amounts.');
    for(const k of ['currentEq','currentGold','gainEq','gainGold','gainGilt','levy'])
      if(!Number.isFinite(c[k])||c[k]<0||c[k]>100)throw Error('Check allocation and gain percentages.');
    if(c.currentEq+c.currentGold>100||!Number.isFinite(c.taxBudget)||c.taxBudget<0)throw Error('Check current weights and levy budget.');
    const total=c.holding+c.contribution;
    if(!total||w.length!==3||!w.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(sum(w)-1)>1e-8)throw Error('Use a positive balance and a feasible target.');
    const initial=mix(c.currentEq,c.currentGold).map(v=>v*c.holding),target=w.map(v=>v*total);
    const deficits=target.map((v,j)=>Math.max(0,v-initial[j]));
    const gap=sum(deficits);
    const added=deficits.map(v=>gap?c.contribution*v/gap:0);
    const trade=target.map((v,j)=>v-initial[j]-added[j]);
    const gains=[c.gainEq,c.gainGold,c.gainGilt];
    const fullGain=sum(trade.map((v,j)=>Math.max(0,-v)*gains[j]/100));
    const cost=fullGain*c.levy/100;
    const policies=[['New cash only',0],['Within levy budget',cost?Math.min(1,c.taxBudget/cost):1],['Full rebalance',1]];
    return policies.map(([name,fraction])=>{
      const final=initial.map((v,j)=>v+added[j]+trade[j]*fraction);
      const sold=sum(trade.map(v=>Math.max(0,-v)))*fraction;
      const distance=sum(final.map((v,j)=>Math.abs(v-target[j])))/total/2;
      return {name,final,sold,gain:fullGain*fraction,levy:cost*fraction,distance,weights:final.map(v=>v/total)};
    });
  }
  const api={defaults,grid,history,market,stats,weights,compare,goal,scenarios,rebalance};
  if(typeof module!=='undefined')module.exports=api;else root.Allocation=api;
})(globalThis);
