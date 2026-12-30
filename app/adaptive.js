/* Compare three policies with identical affordable cash on every paired path. */
(function(root){
  'use strict';
  const L=typeof module==='undefined'?root.Lab:require('./engine');
  function compare(plan,draws,equity,fee,tax,band){
    if(!Number.isFinite(equity)||equity<0||equity>100||!Number.isFinite(fee)||fee<0||fee>5||
      !Number.isFinite(tax)||tax<0||tax>50||!Number.isFinite(band)||band<0||band>30)
      throw Error('Choose equity from 0–100%, annual cost 0–5%, gain reserve 0–50% and band 0–30 points.');
    const goals=plan.goals,n=goals.length,m=plan.rows.length,w=equity/100,drag=(1-fee/100)**(1/12),rate=tax/100;
    if(!draws.length||n<1||n>10||m<1||m>480||goals.some(g=>!Number.isInteger(g.end)||g.end<0||g.end>=m||
      !(g.saved>=0)||!(g.target>0)))throw Error('Check the funding schedule.');
    const months=plan.rows.map((r,t)=>{
      const active=goals.map((g,j)=>j).filter(j=>goals[j].end>=t);
      if(!active.length||!Number.isFinite(r.one)||r.one<0||r.deposits.length!==n||
        r.deposits.some((v,j)=>!Number.isFinite(v)||v<0||goals[j].end<t&&v!==0)||
        Math.abs(r.one-r.deposits.reduce((a,b)=>a+b,0))>.001)throw Error('Deposits do not reconcile.');
      return {active,amount:r.one,fixed:r.deposits};
    });
    const policies=['Fixed deposits','Adaptive deposits','Adaptive + glide'].map(name=>({
      name,hits:0,gaps:[],held:0,trades:0,goals:goals.map(g=>({name:g.name,hits:0,paid:0,gap:0}))}));
    const net=(v,basis)=>v-Math.max(0,v-basis)*rate;
    const a=new Float64Array(m),b=new Float64Array(m);
    for(const draw of draws){
      for(let i=0;i<m;i++){
        const year=draw[Math.floor(i/12)],eq=year?.equity?.[i%12],debt=year?.gilt?.[i%12];
        if(![eq,debt].every(x=>Number.isFinite(x)&&x> -100))throw Error('Check paired returns.');
        a[i]=(1+eq/100)*drag;b[i]=(1+debt/100)*drag;
      }
      for(let k=0;k<3;k++){
        const state=policies[k],basis=goals.map(g=>g.saved),stocks=basis.map(x=>x*w),bonds=basis.map(x=>x*(1-w));
        const need=new Float64Array(n);
        let gap=0;
        for(let t=0;t<m;t++){
          const {active,amount,fixed}=months[t];
          let total=0;
          for(const j of active){
            const g=goals[j],v=stocks[j]+bonds[j],left=g.end-t+1;
            const weight=k===2?w*Math.min(1,left/36):w;
            if(k!==2||Math.abs(stocks[j]-weight*v)>v*band/100+1e-8){
              if(k===2)state.trades++;
              stocks[j]=v*weight;bonds[j]=v-stocks[j];
            }
            stocks[j]*=a[t];bonds[j]*=b[t];
            need[j]=Math.max(0,g.target-net(stocks[j]+bonds[j],basis[j]))/left;
            total+=need[j];
          }
          for(const j of active){
            const g=goals[j],p=k===0||!total?fixed[j]:amount*(need[j]/total);
            const weight=k===2?w*Math.min(1,(g.end-t+1)/36):w;
            stocks[j]+=weight*p;bonds[j]+=(1-weight)*p;basis[j]+=p;
            if(t===g.end){
              const gross=stocks[j]+bonds[j],after=net(gross,basis[j]);
              if(!Number.isFinite(after))throw Error('Path balance is out of range.');
              const miss=Math.max(0,g.target-after);
              const detail=state.goals[j];
              state.held+=gross-after;detail.paid+=basis[j]-g.saved;
              if(miss<.005)detail.hits++;else{gap+=miss;detail.gap+=miss;}
            }
          }
        }
        if(!gap)state.hits++;
        state.gaps.push(gap);
      }
    }
    const count=draws.length;
    for(const s of policies){
      s.held/=count;s.trades/=count;
      s.meanGap=s.gaps.reduce((v,x)=>v+x,0)/count;
      s.joint=plan.firstGap?0:s.hits;
      s.won=s.gaps.filter((x,i)=>!x&&policies[0].gaps[i]>0).length;
      s.lost=s.gaps.filter((x,i)=>x>0&&!policies[0].gaps[i]).length;
      for(const g of s.goals){g.gap/=count;g.paid/=count;}
    }
    return {policies,count,equity,fee,tax,band,firstGap:plan.firstGap};
  }
  function simulate(data,plan,...params){
    const c={...L.defaults,defensive:'gilt',history:'full',block:2};
    const z=compare(plan,L.sample(L.history(data,c),c),...params);
    z.csv=[['Household','Same affordable cash as proportional budget','Opening savings treated as cost basis'],
      ['Equity %',z.equity,'Extra annual cost %',z.fee,'Gain reserve %',z.tax,'Band pp',z.band],
      ['Paths',z.count,'Seed',L.seed,'First unpaid bill',z.firstGap||'None'],
      ['Method','Hits','Joint','Mean gap','Reserve','Mean band trades','Gained','Lost'],
      ...z.policies.map(s=>[s.name,s.hits,s.joint,s.meanGap,s.held,s.trades,s.won,s.lost]),
      ['Method','Goal','Hits','Mean paid','Mean gap'],...z.policies.flatMap(s=>s.goals.map(g=>[s.name,g.name,g.hits,g.paid,g.gap])),
      ['Path',...z.policies.map(s=>s.name+' gap')],...z.policies[0].gaps.map((_,i)=>[i+1,...z.policies.map(s=>s.gaps[i])])];
    return z;
  }
  const api={compare,simulate};
  if(typeof module==='undefined')root.AdaptiveGoals=api;else module.exports=api;
})(globalThis);
