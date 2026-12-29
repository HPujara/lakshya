/* Separate, target-free accumulation model. No goal inputs or success thresholds. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const lab=node?require('./engine'):root.Lab;
  const rules=node?require('./rules'):root.LAKSHYA_PPF;
  const defaults=Object.freeze({age:25,end:60,eq:9000,gold:2000,gilt:0,cash:4000,ppf:0,
    eqStart:0,goldStart:0,giltStart:0,cashStart:0,step:5,inflation:6,fixed:6,fee:0,ppfRate:7,
    extend:false,early:true,block:2,pause:0,expense:0,shock:1,crash:0,flat:0,extraInflation:0});
  const amounts=['eq','gold','gilt','cash','ppf','eqStart','goldStart','giltStart','cashStart'];
  const limits={age:[0,99],end:[1,100],step:[0,20],inflation:[0,20],fixed:[-5,20],fee:[0,5],
    ppfRate:[0,15],block:[1,3],pause:[0,12],expense:[0,1e9],shock:[1,60],crash:[0,80],
    flat:[0,60],extraInflation:[0,10]};
  for(const k of amounts)limits[k]=[0,k.endsWith('Start')?1e9:1e7];
  function validate(p){
    for(const [k,[min,max]] of Object.entries(limits)){
      if(!Number.isFinite(p[k])||p[k]<min||p[k]>max||
        (!['step','inflation','fee','fixed','ppfRate','extraInflation'].includes(k)&&!Number.isInteger(p[k])))
        throw new Error('Check '+k+' ('+min+' to '+max+').');
    }
    if(p.end<=p.age || p.end-p.age>60)throw new Error('Choose a future age between 1 and 60 years from your current age.');
    if((p.expense||p.pause)&&p.shock>p.end-p.age)throw new Error('Choose a shock year within the projection.');
    if(p.ppf && (p.ppf<rules.openingMin || p.ppf%rules.increment || 12*p.ppf>rules.annualMax))
      throw new Error('For a new PPF account, set a monthly amount of ₹500–₹12,500 in ₹50 steps, or enter zero.');
    if(typeof p.extend!=='boolean'||typeof p.early!=='boolean')throw new Error('Check PPF options.');
  }
  function ppfSchedule(p){
    validate(p);
    const maturity=1+rules.fullYearsAfterOpening;
    const rows=[{amount:0,deposits:0,locked:false}];
    let amount=0,deposits=0;
    for(let y=1;y<=p.end-p.age;y++){
      const deposit=y<=maturity||p.extend?p.ppf:0;
      // Monthly simple interest on eligible balances, credited at financial year end.
      let interest=0;
      for(let m=0;m<12;m++){
        interest+=(amount+(p.early?deposit:0))*p.ppfRate/1200;
        amount+=deposit;
      }
      amount+=interest;
      deposits+=12*deposit;
      const locked=amount>0 && (y<maturity || (p.extend&&(y-maturity)%rules.extensionYears!==0));
      rows.push({amount,deposits,locked});
    }
    return rows;
  }
  function paths(data,p,n=lab.paths,seed=lab.seed){
    validate(p);
    const start=data.gold.start-data.start;
    const equity=data.monthly.slice(start),gold=data.gold.months,gilt=data.gilt.months;
    if(!Number.isInteger(n)||n<1||start<0||data.gilt.start!==data.gold.start||gilt.length!==gold.length||gold.length!==equity.length||gold.length<p.block||
      [...gold,...gilt,...equity].some(a=>a.length!==12||a.some(x=>!Number.isFinite(x)||x<=-100)))
      throw new Error('Check paired monthly histories.');
    const rng=lab.random(seed);
    const sample=Array.from({length:n},()=>{
      const indices=new Uint16Array(60);
      for(let k=0;k<60;k+=p.block){
        const offset=Math.floor(rng()*(gold.length-p.block+1));
        for(let j=0;j<p.block && k+j<60;j++)indices[k+j]=offset+j;
      }
      return indices;
    });
    return {sample,equity,gold,gilt,block:p.block};
  }
  function percentile(values){
    values.sort((a,b)=>a-b);
    return {low:lab.quantile(values,.1),mid:lab.quantile(values,.5),high:lab.quantile(values,.9)};
  }
  function run(p,draws,trace=true){
    validate(p);
    const {sample,equity,gold,gilt}=draws;
    if(!sample.length || draws.block!==p.block)throw new Error('Resample after changing the block length.');
    const years=p.end-p.age,retirement=ppfSchedule(p),opening=[p.eqStart,p.goldStart,p.giltStart,p.cashStart];
    const start=opening.reduce((a,b)=>a+b,0);
    const flow=[p.eq,p.gold,p.gilt,p.cash];
    const fee=(1-p.fee/100)**(1/12),fixed=(1+p.fixed/100)**(1/12);
    const paid=[start],byAsset=opening.slice(),yearly=[];
    const factors=Array.from({length:years},(_,i)=>{
      const year=i+1, pause=year===p.shock?p.pause:0;
      const multiplier=(1+p.step/100)**i;
      const payment=flow.map(x=>x*multiplier);
      yearly.push(payment);
      payment.forEach((amt,j)=>byAsset[j]+=amt*(12-pause));
      paid.push(byAsset.reduce((a,b)=>a+b,0)+retirement[year].deposits);
      const crash=p.crash && year===Math.max(1,years-1);
      return equity.map((eq,k)=>{
        const growth=flow.map(()=>1),units=flow.map(()=>0);
        for(let m=0;m<12;m++){
          const er=crash?(m===0?-p.crash:0):i<p.flat?0:eq[m];
          const returns=[1+er/100,1+gold[k][m]/100,1+gilt[k][m]/100,fixed];
          for(let j=0;j<flow.length;j++){
            const f=returns[j]*fee;
            growth[j]*=f;
            units[j]=units[j]*f+(m>=pause?1:0);
          }
        }
        return {growth,units};
      });
    });
    const end=[],gains=[],accessible=[],assets=flow.map(()=>[]);
    const values=trace?paid.map(()=>[]):null;
    let missed=0;
    for(const row of sample){
      const balance=opening.slice();
      let spent=0;
      if(trace)values[0].push(start);
      for(let i=0;i<years;i++){
        const {growth,units}=factors[i][row[i]];
        for(let j=0;j<flow.length;j++)balance[j]=balance[j]*growth[j]+yearly[i][j]*units[j];
        if(p.expense && i+1===p.shock){
          let due=p.expense;
          // Spend fixed-rate savings first, then gilt, gold, then equity. PPF is untouched.
          for(let j=flow.length-1;j>=0;j--){
            const take=Math.min(balance[j],due);
            balance[j]-=take;due-=take;
          }
          spent=p.expense-due;
          if(due>.000001)missed++;
        }
        if(trace)values[i+1].push(balance[0]+balance[1]+balance[2]+balance[3]+retirement[i+1].amount);
      }
      const total=balance[0]+balance[1]+balance[2]+balance[3]+retirement[years].amount;
      end.push(total);
      if(trace){
        gains.push(total+spent-paid[years]);
        accessible.push(retirement[years].locked?balance[0]+balance[1]+balance[2]+balance[3]:total);
        balance.forEach((v,j)=>assets[j].push(v));
      }
    }
    const final=percentile(end);
    const result={n:sample.length,years,...final,median:final.mid,paid:paid[years],missed:missed/sample.length};
    if(trace){
      const pp=retirement[years];
      result.bands=values.map((a,y)=>({y,age:p.age+y,paid:paid[y],...percentile(a)}));
      result.gain=percentile(gains).mid;
      // Preserve path order before sorting for the displayed median.
      result.openings=accessible.map(cash=>({cash,annuity:0}));
      result.available=percentile(accessible).mid;
      result.ppf=pp;
      result.assets=assets.map((v,j)=>({...percentile(v),paid:byAsset[j]}));
      result.assets.push({low:pp.amount,mid:pp.amount,high:pp.amount,paid:pp.deposits});
    }
    return result;
  }
  function spendingAtRetirement(p,amount,today){
    validate(p);
    if(!Number.isSafeInteger(amount)||amount<1||amount>1e7||typeof today!=='boolean')
      throw Error('Check the monthly spending amount and its price basis.');
    const factor=lab.scale(p,p.end-p.age);
    const nominal=today?Math.round(amount*factor):amount;
    if(nominal>1e7)throw Error('The inflation-adjusted first monthly bill exceeds the ₹1 crore model limit. Check spending and By age inflation.');
    return {entered:amount,today,nominal,current:today?amount:amount/factor,factor};
  }
  const monthlyKeys=Object.freeze(['eq','gold','gilt','cash','ppf']);
  function monthlyMix(p){
    return Object.freeze(Object.fromEntries(monthlyKeys.map(k=>[k,p[k]])));
  }
  function compareMonthly(p,draws,pin){
    // Only the five monthly amounts differ. Reuse the exact same market paths.
    const q={...p,...monthlyMix(pin)};
    return run(q,draws);
  }
  const api={defaults,limits,validate,ppfSchedule,paths,run,rules,monthlyKeys,monthlyMix,compareMonthly,spendingAtRetirement};
  if(node)module.exports=api;else root.ByAge=api;
})(globalThis);