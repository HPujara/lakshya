/* Month-by-month investment reconstruction, with an identical cash-flow comparison. */
(function(root){
  'use strict';
  const B=typeof module==='undefined'?root.Benchmarks:require('./benchmarks');
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const defaults={eq:'nifty50',bond:'gov',metal:'bees',equity:60,debt:30,initial:100000,add:5000,
    step:0,every:6,cost:10,from:'2023-06',to:'2025-12'};
  function align(data,c){
    const {history,indices}=data.references,b=data.benchmarks;
    if(!Object.hasOwn(indices.labels,c.eq)||!(c.bond==='gilt'||Object.hasOwn(b.labels,c.bond))||
       !['hdfc','bees'].includes(c.metal))throw Error('Select a series for each asset.');
    const matched=B.period(history.points,c.from,c.to),levels=data.priceIndex.levels;
    const gold=new Map(b.gold.map(g=>[g.date,g[c.metal]])),fixed=new Map(b.debt.map(r=>[r.date,r]));
    if(gold.size!==b.gold.length||fixed.size!==b.debt.length)throw Error('Duplicate asset dates.');
    return matched.map((r,i)=>{
      const bond=fixed.get(r.date),g0=gold.get(r.previous),g1=gold.get(r.date);
      const open=levels[r.previous.slice(0,7)],close=levels[r.date.slice(0,7)];
      if(!bond||bond.dashboard!==r.dashboard||(i&&matched[i-1].date!==r.previous)||
         ![g0,g1,open,close].every(v=>Number.isFinite(v)&&v>0))
        throw Error('Check matching ETF closes, bond dates and CPI levels.');
      const returns=[r.returns[c.eq],c.bond==='gilt'?bond.gilt:bond[c.bond]?.pct,100*(g1/g0-1)];
      if(!returns.every(x=>Number.isFinite(x)&&x> -100))throw Error('Missing asset return.');
      return {date:r.date,previous:r.previous,open,close,returns};
    });
  }
  function simulate(market,c,every){
    const weights=[c.equity,c.debt,100-c.equity-c.debt].map(x=>x/100);
    const base=market[0].open;
    let holdings=[0,0,0],paid=0,realPaid=0,peak=1,unit=1,drawdown=0,traded=0,charges=0;
    const rows=market.map((r,i)=>{
      const deposit=(i?0:c.initial)+c.add*(1+c.step/100)**Math.floor(i/12);
      paid+=deposit;realPaid+=deposit*base/r.open;
      const before=sum(holdings)+deposit;
      holdings=holdings.map((v,j)=>(v+deposit*weights[j])*(1+r.returns[j]/100));
      const gross=sum(holdings);
      // Do not pay to restore weights after the final observation.
      const reset=Boolean(every&&(i+1)%every===0&&i+1<market.length);
      const moved=reset?sum(holdings.map((v,j)=>Math.abs(v-gross*weights[j])))/2:0;
      const fee=moved*c.cost/10000;
      if(reset)holdings=weights.map(w=>(gross-fee)*w);
      const balance=sum(holdings);
      if(!Number.isFinite(balance)||balance<=0)throw Error('Invalid portfolio value.');
      unit*=balance/before;peak=Math.max(peak,unit);drawdown=Math.min(drawdown,100*(unit/peak-1));
      traded+=moved;charges+=fee;
      return {...r,holdings,deposit,paid,realPaid,reset,moved,fee,balance,real:balance*base/r.close,unit};
    });
    const last=rows.at(-1);
    return {rows,last,traded,charges,drawdown,returnPct:100*(unit-1),resets:rows.filter(r=>r.reset).length};
  }
  function replay(data,c){
    if(![c.initial,c.add].every(v=>Number.isInteger(v)&&v>=0&&v<=1e9)||!(c.initial+c.add))
      throw Error('Use whole rupees from 0 to 100 crore. Enter a positive starting sum or contribution.');
    if(![c.equity,c.debt].every(v=>Number.isInteger(v)&&v>=0&&v<=100)||c.equity+c.debt>100)
      throw Error('Use whole percentage weights. Equity and bonds together cannot exceed 100%.');
    if(![1,3,6,12].includes(c.every)||!Number.isFinite(c.cost)||c.cost<0||c.cost>500||
       !Number.isFinite(c.step)||c.step<0||c.step>50)throw Error('Check frequency, annual increase (0–50%) and cost (0–500 bp).');
    const market=align(data,c);
    const names=[data.references.indices.labels[c.eq],c.bond==='gilt'?data.gilt.name:data.benchmarks.labels[c.bond],
      c.metal==='bees'?'GOLDBEES':'HDFCGOLD'];
    const plan=simulate(market,c,c.every),hold=simulate(market,c,0);
    const csv=[['Lakshya','Historical replay before tax'],['First month',c.from,'Last month',c.to],
      ['Starting INR',c.initial,'Monthly INR',c.add,'Annual increase %',c.step],
      ['Restore weights every (months)',c.every,'Basis points per INR moved',c.cost],
      ['Equity %',c.equity,'Debt %',c.debt,'Gold %',100-c.equity-c.debt],
      ['CPI vintage',data.priceIndex.vintage,'CPI SHA-256',data.priceIndex.hash],
      ['Equity SHA-256',data.references.history.sha256],['Debt SHA-256',c.bond==='gilt'?data.gilt.hash:data.benchmarks.bondHash],
      ['Gold SHA-256',c.metal==='bees'?data.benchmarks.beesHash:data.benchmarks.hdfcHash],
      ['Deposit date','Close','Deposit INR','Total paid INR',...names.map(n=>n+' %'),...names.map(n=>n+' INR'),
       'Rebalanced','Moved INR','Cost INR','Final INR','No sales INR','Opening CPI','Closing CPI','Real paid INR','Real value INR','No sales real INR','Growth per INR'],
      ...plan.rows.map((r,i)=>[r.previous,r.date,r.deposit,r.paid,...r.returns,...r.holdings,r.reset?'Yes':'No',
        r.moved,r.fee,r.balance,hold.rows[i].balance,r.open,r.close,r.realPaid,r.real,hold.rows[i].real,r.unit])];
    return {names,plan,hold,csv};
  }
  const api={defaults,replay};
  if(typeof module!=='undefined')module.exports=api;else root.MixHistory=api;
})(globalThis);
