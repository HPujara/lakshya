/* Apply precomputed affordable deposits to the same sampled returns in both plans. */
(function(root){
  'use strict';
  const Lab=typeof module==='undefined'?root.Lab:require('./engine');
  const strategies=['priority','shared'];
  function run(results,draws,equity,fee){
    if(!Number.isInteger(equity)||equity<0||equity>100||!Number.isFinite(fee)||fee<0||fee>5)
      throw Error('Use a whole equity percentage from 0 to 100 and annual costs of 0–5%.');
    const n=draws.length,total=results.priority.rows.length,weight=equity/100,drag=(1-fee/100)**(1/12);
    if(!n||!total||total>480||total!==results.shared.rows.length)throw Error('Check months and paths.');
    const plans=strategies.map(key=>{
      const s=results[key],goals=s.goals.map((g,j)=>{
        const deposits=s.rows.slice(0,g.end+1).map(r=>r.deposits[j]);
        if(deposits.length!==g.end+1||!deposits.every(v=>Number.isFinite(v)&&v>=0))
          throw Error('Missing scheduled contribution.');
        return {name:g.name,due:g.due,target:g.target,saved:g.saved,deposits,values:[],hits:0};
      });
      return {key,goals,hits:0,gaps:[],bills:s.firstGap};
    });
    const factors=new Float64Array(total),pairs={both:0,priority:0,shared:0,neither:0};
    for(const draw of draws){
      for(let t=0;t<total;t++){
        const row=draw[Math.floor(t/12)],e=row?.equity?.[t%12],g=row?.gilt?.[t%12];
        if(![e,g].every(v=>Number.isFinite(v)&&v> -100))throw Error('Missing paired market month.');
        factors[t]=(1+(e*weight+g*(1-weight))/100)*drag;
      }
      const met=[];
      for(const plan of plans){
        let gap=0,ok=true;
        for(const goal of plan.goals){
          let v=goal.saved;
          for(let i=0;i<goal.deposits.length;i++)v=v*factors[i]+goal.deposits[i];
          if(!Number.isFinite(v))throw Error('Check the path value.');
          goal.values.push(v);
          if(goal.target-v<.005)goal.hits++;
          else{ok=false;gap+=goal.target-v;}
        }
        if(ok)plan.hits++;
        met.push(ok);plan.gaps.push(gap);
      }
      pairs[met[0]?(met[1]?'both':'priority'):(met[1]?'shared':'neither')]++;
    }
    for(const plan of plans){
      for(const goal of plan.goals){
        const sorted=goal.values.sort((a,b)=>a-b);
        goal.p10=Lab.quantile(sorted,.1);goal.median=Lab.quantile(sorted,.5);goal.p90=Lab.quantile(sorted,.9);
        delete goal.values;
      }
      plan.meanGap=plan.gaps.reduce((s,x)=>s+x,0)/n;
      plan.joint=plan.bills?0:plan.hits;
    }
    return {plans,n,pairs,equity,fee};
  }
  function simulate(data,results,equity,fee){
    const config={...Lab.defaults,defensive:'gilt',history:'full',block:2};
    const z=run(results,Lab.sample(Lab.history(data,config),config),equity,fee);
    z.csv=[['Lakshya','Fixed monthly goal schedules on shared sampled markets'],
      ['Paths',z.n,'Seed',Lab.seed,'Block years',config.block,'Equity %',equity,'Annual fee %',fee],
      ['History',data.gilt.start,'through',data.gilt.start+data.gilt.months.length-1,'Gilt SHA-256',data.gilt.hash],
      ['Both',z.pairs.both,'Only priority',z.pairs.priority,'Only shared',z.pairs.shared,'Neither',z.pairs.neither],
      ['Method','All goals met','All goals and bills met','Mean gap INR'],
      ...z.plans.map(p=>[p.key,p.hits,p.joint,p.meanGap]),
      ['Method','Goal','Due','Target INR','Hits','P10 INR','Median INR','P90 INR'],
      ...z.plans.flatMap(p=>p.goals.map(g=>[p.key,g.name,g.due,g.target,g.hits,g.p10,g.median,g.p90])),
      ['Path','Priority shortfall INR','Proportional shortfall INR'],...z.plans[0].gaps.map((v,i)=>[i+1,v,z.plans[1].gaps[i]])];
    return z;
  }
  const api={run,simulate};
  if(typeof module!=='undefined')module.exports=api;else root.GoalMarkets=api;
})(globalThis);
