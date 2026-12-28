/* Compare alternative uses of one monthly payment. No account identifiers or target required. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const rules=node?require('./product-rules'):root.LakshyaProductRules;
  const L=node?require('./engine'):root.Lab;
  const defaults={
    products:{age:30,end:60,monthly:5000,equity:60,fee:.5,inflation:5,rate:7,early:true,need:0},
    child:{age:5,end:18,monthly:5000,equity:60,fee:.5,inflation:5,rate:8,early:true,passed:false,fees:1200000}
  };
  function validate(p){
    if(!['products','child'].includes(p.mode))throw Error('Choose an account type.');
    const child=p.mode==='child';
    const guard=(k,min,max,integer=true)=>{
      const v=p[k];
      if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))
        throw Error('Check '+k+' ('+min+'–'+max+').');
    };
    guard('age',child?0:18,child?17:59);
    guard('end',p.age+1,child?18:Math.min(75,p.age+40));
    guard('monthly',child?rules.vatsalya.minimum:rules.nps.minimum,1000000);
    guard('equity',child?50:0,75);
    guard('fee',0,5,false);guard('inflation',0,20,false);guard('rate',0,15,false);
    guard(child?'fees':'need',0,1000000000);
    if(Math.abs(p.rate*100-Math.round(p.rate*100))>1e-8)throw Error('Enter an assumed rate with at most two decimals.');
    if(typeof p.early!=='boolean'||(child&&typeof p.passed!=='boolean'))throw Error('Invalid account options.');
  }
  function pensionExit(mode,amount,age,years,paid){
    if(![amount,paid].every(x=>Number.isFinite(x)&&x>=0)||!Number.isInteger(years)||years<1||
        !Number.isInteger(age)||age<0||!['child','products'].includes(mode))throw Error('Invalid exit inputs.');
    // Evaluate thresholds before display rounding. Suppress machine noise at exact rupee boundaries.
    const rounded=Math.round(amount);
    if(Math.abs(rounded-amount)<32*Number.EPSILON*Math.max(1,amount))amount=rounded;
    const a=rules.nps,v=rules.vatsalya;
    const split=(kind,cash,partial=false,alternative=null)=>({kind,cash,
      annuity:partial?0:amount-cash,retained:partial?amount-cash:0,alternative});
    if(mode==='child'){
      if(age+years>v.majority)throw Error('This Vatsalya example stops at 18.');
      if(age+years<v.majority){
        if(years<v.wait)return split('Waiting period',0,true);
        return split('First education request',Math.min(amount,paid*v.partial),true);
      }
      return amount<v.fullBelow?split('Full exit at 18',amount):split('Exit with annuity at 18',amount*v.exitFraction);
    }
    if(age<18||age>=60)throw Error('This example assumes entry from age 18 through 59.');
    const normal=years>=a.years||age+years>=a.exitAge;
    if(!normal)return amount<=a.earlyFull?split('Full early exit',amount):split('Early exit with annuity',amount*a.earlyFraction);
    if(amount<=a.normalFull)return split('Full normal exit',amount);
    const alternative=amount<=a.specialUpper?{cash:a.specialCash,deferred:amount-a.specialCash}:null;
    return split('Normal exit with annuity',amount*a.normalFraction,false,alternative);
  }
  function smallSavings(p){
    const child=p.mode==='child',s=child?rules.ssy:rules.ppf;
    const label=child?'Sukanya Samriddhi':'PPF';
    if(child&&p.age>=s.underAge)return {label,reason:'A new Sukanya account requires a girl under age 10 at opening.'};
    if(p.monthly<s.openingMin||p.monthly%s.increment||p.monthly*12>s.annualMax)
      return {label,reason:label+' comparison needs level payments of ₹'+s.openingMin+'–₹12,500 in ₹50 steps. Your pension amount is unchanged.'};
    const maturity=child?s.maturity:1+s.fullYearsAfterOpening;
    const depositYears=child?s.depositYears:maturity;
    const horizon=p.end-p.age;
    const rows=[{year:0,paid:0,balance:0,interest:0}];
    let balance=0,paid=0;
    // New April opening. Interest uses eligible monthly balances and annual rupee rounding.
    for(let y=1;y<=Math.max(maturity,horizon);y++){
      const payment=y<=depositYears?p.monthly:0;
      let total=0;
      for(let m=0;m<12;m++){
        total+=balance+(p.early?payment:0);
        balance+=payment;paid+=payment;
      }
      const interest=Math.round(total*Math.round(p.rate*100)/120000);
      balance+=interest;
      rows.push({year:y,balance,paid,interest});
    }
    // A single hypothetical request at the start of the next financial year.
    const last=rows[horizon];
    let cash=0,kind='Waiting period';
    if(horizon>=maturity){cash=last.balance;kind='Mature balance';}
    else if(child){
      if(p.end>=s.educationAge||p.passed){
        cash=Math.min(p.fees,last.balance*s.partial);kind='Documented education costs';
      }else kind='Age or school condition unmet';
    }else if(horizon>=1+s.waitAfterOpeningYear){
      const fourth=rows[horizon+1-s.lookback].balance;
      cash=s.partial*Math.min(fourth,last.balance);kind='First partial withdrawal';
    }
    return {label,rows,maturity,depositYears,balance:last.balance,paid:last.paid,cash,kind};
  }
  function bands(sample){
    sample.sort((a,b)=>a-b);
    return {low:L.quantile(sample,.1),mid:L.quantile(sample,.5),high:L.quantile(sample,.9)};
  }
  function project(p,draws){
    validate(p);
    const child=p.mode==='child',years=p.end-p.age;
    if(!draws.length)throw Error('No market paths available.');
    const annualFee=(1-p.fee/100)**(1/12),w=p.equity/100;
    const cache=new Map();
    function factors(row){
      if(cache.has(row))return cache.get(row);
      if(row?.equity?.length!==12||row?.gilt?.length!==12)throw Error('Incomplete paired history.');
      let growth=1,units=0;
      for(let m=0;m<12;m++){
        const e=row.equity[m],g=row.gilt[m];
        if(![e,g].every(x=>Number.isFinite(x)&&x>-100))throw Error('Bad monthly return.');
        const factor=(1+(w*e+(1-w)*g)/100)*annualFee;
        growth*=factor;
        units=(units+1)*factor;
      }
      const z={growth,units};cache.set(row,z);return z;
    }
    const values=Array.from({length:years},()=>[]);
    for(const path of draws){
      let corpus=0;
      for(let i=0;i<years;i++){
        const {growth,units}=factors(path[i]);
        corpus=corpus*growth+units*p.monthly;
        values[i].push(corpus);
      }
    }
    const routes={};
    const need=child?p.fees:p.need;
    let coverage=null,openings=null;
    const rows=values.map((balances,i)=>{
      const year=i+1,paid=p.monthly*12*year;
      const exits=balances.map(x=>pensionExit(p.mode,x,p.age,year,paid));
      if(year===years){
        // Preserve path-level cash and annuity pairs before computing marginal quantiles.
        if(!child)openings=exits.map(({cash,annuity})=>({cash,annuity}));
        for(const e of exits)routes[e.kind]=(routes[e.kind]||0)+1;
        if(need){
          const gaps=exits.map(e=>Math.max(0,need-e.cash)).filter(x=>x>1e-6);
          coverage={need,balanceHits:balances.filter(x=>x+1e-6>=need).length,cashHits:exits.length-gaps.length,
            meanMiss:gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0};
        }
      }
      const cash=bands(exits.map(e=>e.cash));
      const balance=bands(balances);
      const atMedian=pensionExit(p.mode,balance.mid,p.age,year,paid);
      return {year,age:p.age+year,paid,balance,cash,atMedian,today:cash.mid/(1+p.inflation/100)**year};
    });
    const tier2=!child&&p.monthly>=rules.nps.tier2Opening;
    return {rows,last:rows.at(-1),routes,coverage,openings,n:draws.length,savings:smallSavings(p),tier2};
  }
  const api={rules,defaults,validate,pensionExit,smallSavings,project};
  if(node)module.exports=api;else root.LakshyaProducts=api;
})(globalThis);