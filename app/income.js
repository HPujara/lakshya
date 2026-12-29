/* Retirement cash flows and deterministic savings ledgers. No network or customer data. */
(function(root){
  'use strict';
  const L=typeof module!=='undefined'?require('./engine'):root.Lab;
  const costs=typeof module!=='undefined'?require('./costs'):root.LakshyaCosts;
  const seed=730011;
  const sources=Object.freeze({
    reviewed:'2026-12-29',interest:'https://www.incometaxindia.gov.in/en/taxation-of-dividend-and-interest',insuranceCap:500000,
    insurance:'https://www.dicgc.org.in/guide-to-deposit-insurance',
    premature:'https://rbi.org.in/SCRIPTs/BS_ViewMasDirections.aspx?id=13157',
    deposit:'https://sbi.co.in/documents/53471/54611/170821-Policy%20on%20Depositors%20Rights.pdf/b08a117b-5c6b-d678-ce49-3cbe4317d05b?t=1629197392998#page=31',
    epf:'https://eproceedings.epfindia.gov.in/uploads/judgement/279930000192025-1.pdf#page=3',
    annuity:'https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf#page=21'
  });
  const defaults={
    retire:{age:60,end:90,cash:10000000,annuity:0,payout:6,pension:0,spend:50000,inflation:5,equity:40,fee:.5,expense:0,when:5},
    epf:{opening:300000,employee:3000,employer:1000,extra:1000,raise:5,rate:8,inflation:5,years:20},
    deposit:{amount:400000,rate:7,term:3,renewals:1,renewRate:6,taxRate:20,inflation:5,other:50000}
  };
  function check(x,lo,hi,name,integer=true){
    if(!Number.isFinite(x)||x<lo||x>hi||(integer&&!Number.isSafeInteger(x)))throw Error('Check '+name+' ('+lo+'–'+hi+').');
  }
  function rate(x,k,max=20){
    check(x,0,max,k,false);
    if(Math.abs(x*100-Math.round(x*100))>1e-7)throw Error('Use up to two decimals for '+k+'.');
  }
  function epf(p){
    for(const k of ['opening','employee','employer','extra'])check(p[k],0,k==='opening'?1e9:1e6,k);
    check(p.years,1,45,'years');
    for(const k of ['raise','inflation','rate'])rate(p[k],k);
    let balance=p.opening,base=p.opening,credits=0,extraPaid=0;
    const rows=[];
    const interest=(start,payment)=>Math.round((12*start+66*payment)*Math.round(p.rate*100)/120000);
    for(let year=1;year<=p.years;year++){
      const growth=(1+p.raise/100)**(year-1);
      const emp=Math.round(p.employee*growth),org=Math.round(p.employer*growth);
      const monthly=emp+org+p.extra;
      // Monthly credits have 11, 10, ... 0 months of interest in the credit year.
      const earned=interest(balance,monthly);
      base+=12*(emp+org)+interest(base,emp+org);
      balance+=monthly*12+earned;credits+=monthly*12;extraPaid+=p.extra*12;
      rows.push({year,employee:emp*12,employer:org*12,extra:p.extra*12,interest:earned,credits,balance,
        base,today:balance/(1+p.inflation/100)**year});
    }
    return {rows,last:rows.at(-1),earned:balance-p.opening-credits,extraPaid,extraGrowth:balance-base-extraPaid};
  }
  // Anchor every quarter to the opening day. Clipping February never moves later dates.
  function depositDates(opened,term,renewals){
    check(term,1,10,'deposit term');check(renewals,0,3,'renewals');
    if(typeof opened!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(opened)||opened<'1900-01-01'||opened>'2099-12-31'||
        !Number.isFinite(Date.parse(opened))||new Date(opened).toISOString().slice(0,10)!==opened)
      throw Error('Enter a valid opening date from 1900 to 2099.');
    const [year,month,day]=opened.split('-').map(Number);
    return Array.from({length:term*4*(renewals+1)},(_,i)=>{
      const m=month-1+3*(i+1);
      const last=new Date(Date.UTC(year,m+1,0)).getUTCDate();
      return new Date(Date.UTC(year,m,Math.min(day,last))).toISOString().slice(0,10);
    });
  }
  function accessPlan(p,rows){
    const actions=new Map();
    for(const item of p.withdrawals){
      if(!item||!rows.some(r=>r.date===item.date)||item.date===rows.at(-1).date)
        throw Error('Pick a quarter date before final maturity for each withdrawal.');
      if(actions.has(item.date))throw Error('Combine withdrawals on '+item.date+' into one request.');
      actions.set(item.date,item);
    }
    let principal=p.amount,paid=0,paidPV=0,adjustment=0,closed=null;
    const events=[],quarters=4*p.term;
    for(const r of rows){
      const elapsed=(r.quarter-1)%quarters+1,atMaturity=elapsed===quarters;
      const action=actions.get(r.date);
      const startPrincipal=principal;
      let released=0,cash=0,change=0,exitRate='',heldRate='',penalty='';
      if(action){
        if(closed)throw Error('The deposit already closed on '+closed+'. Remove later requests.');
        released=action.principal==='all'?principal:action.principal;
        if(action.principal!=='all')check(released,1,1e12,'principal to withdraw');
        if(released>principal+1e-7)throw Error('On '+r.date+' the remaining term principal is ₹'+
          principal.toLocaleString('en-IN',{maximumFractionDigits:2})+'. Reduce the request or choose full closure.');
        if(Math.abs(released-principal)<1e-7)released=principal;
        if(atMaturity)exitRate=r.apr;
        else{
          heldRate=action.heldRate;penalty=action.penalty;
          rate(heldRate,'rate for time held');rate(penalty,'penalty in percentage points');
          exitRate=Math.max(0,heldRate-penalty);
        }
        // Reprice only the released slice, starting at the most recent renewal.
        cash=released*(1+exitRate/400)**elapsed;
        change=released*(1+r.apr/400)**elapsed-cash;
        principal-=released;
        paid+=cash;paidPV+=cash/(1+p.inflation/100)**(r.quarter/4);
        adjustment+=change;
        if(principal===0)closed=r.date;
      }
      const balance=principal*(1+r.apr/400)**elapsed;
      const line={startPrincipal,released,heldRate,penalty,exitRate,cash,change,paid,balance,total:paid+balance};
      r.access=line;
      if(action)events.push({date:r.date,atMaturity,...line});
      if(atMaturity)principal=balance;
    }
    const last=rows.at(-1),balance=last.access.balance,total=paid+balance;
    return {events,closed,paid,balance,total,adjustment,difference:last.balance-total,
      presentValue:paidPV+balance/(1+p.inflation/100)**(rows.length/4)};
  }
  function deposit(p){
    check(p.amount,1,1e9,'principal');check(p.other,0,1e9,'other deposits');
    const opened=p.opened===undefined?'2026-12-29':p.opened;
    const dates=depositDates(opened,p.term,p.renewals);
    const renewRates=p.renewRates===undefined?Array(p.renewals).fill(p.renewRate):p.renewRates;
    if(!Array.isArray(renewRates)||renewRates.length!==p.renewals)throw Error('Supply one rate for each renewal.');
    for(const apr of renewRates)rate(apr,'renewal rate');
    if(p.withdrawals!==undefined&&!Array.isArray(p.withdrawals))throw Error('Check the withdrawal schedule.');
    for(const k of ['rate','renewRate','inflation'])rate(p[k],k);
    const taxRate=p.taxRate===undefined?0:p.taxRate;
    rate(taxRate,'marginal tax rate',30);
    const effectiveRate=costs.marginalRate(taxRate)*(1+costs.rules.cess);
    let netBalance=p.amount,interestTax=0,netPaid=0,netPaidPV=0;
    const rows=[],cycles=[];
    let balance=p.amount,paid=0,paidPV=0,unchanged=p.amount;
    const excess=value=>Math.max(0,value+p.other-sources.insuranceCap);
    let firstExcess=excess(balance)>0?0:null;
    for(let q=1;q<=p.term*4*(p.renewals+1);q++){
      const termIndex=Math.floor((q-1)/(4*p.term));
      const apr=termIndex?renewRates[termIndex-1]:p.rate;
      const earned=balance*apr/400,distribution=p.amount*apr/400;
      const deflator=(1+p.inflation/100)**(q/4);
      balance+=earned;paid+=distribution;paidPV+=distribution/deflator;
      // Fund tax from this quarter's interest before the next quarter compounds.
      const netPathInterest=netBalance*apr/400,quarterTax=netPathInterest*effectiveRate;
      const netDistribution=distribution*(1-effectiveRate);
      netBalance+=netPathInterest-quarterTax;interestTax+=quarterTax;
      netPaid+=netDistribution;netPaidPV+=netDistribution/deflator;
      unchanged*=1+p.rate/400;
      if(firstExcess===null&&excess(balance)>1e-6)firstExcess=q;
      const row={quarter:q,date:dates[q-1],apr,earned,balance,distribution,paid,today:balance/deflator,
        netBalance,interestTax,quarterTax,netDistribution,netPaid,netToday:netBalance/deflator,
        netPayoutPV:netPaidPV+p.amount/deflator,payoutTax:paid-netPaid,
        payoutPV:paidPV+p.amount/deflator,excess:excess(balance)};
      rows.push(row);
      if(q%(4*p.term)===0)cycles.push(row);
    }
    const access=p.withdrawals?.length?accessPlan(p,rows):null;
    return {rows,cycles,opened,renewRates,access,effectiveRate,last:rows.at(-1),unchanged,firstExcess,initialExcess:excess(p.amount)};
  }
  function validateRetirement(p){
    check(p.age,19,85,'starting age');check(p.end,p.age+1,Math.min(100,p.age+40),'end age');
    for(const k of ['cash','annuity','expense'])check(p[k],0,1e9,k);
    check(p.spend,1,1e7,'monthly spending');check(p.pension,0,1e7,'other pension');
    check(p.when,1,p.expense?p.end-p.age:40,'expense year');
    check(p.equity,0,100,'equity');rate(p.fee,'fee',5);rate(p.inflation,'inflation');rate(p.payout,'annuity payout');
  }
  function band(v){
    v.sort((a,b)=>a-b);
    return {low:L.quantile(v,.1),mid:L.quantile(v,.5),high:L.quantile(v,.9)};
  }
  function monthlyFactors(p){
    const cache=new Map(),w=p.equity/100,fee=(1-p.fee/100)**(1/12);
    return row=>{
      if(cache.has(row))return cache.get(row);
      if(row?.equity?.length!==12||row?.gilt?.length!==12)throw Error('Incomplete retirement history.');
      const factors=Array.from({length:12},(_,i)=>{
        const e=row.equity[i],g=row.gilt[i];
        if(!Number.isFinite(e)||!Number.isFinite(g)||Math.min(e,g)<=-100)throw Error('Invalid monthly return.');
        return (1+(w*e+(1-w)*g)/100)*fee;
      });
      cache.set(row,factors);return factors;
    };
  }
  // Discount the monthly cash gaps on each path to find the starting top-up required.
  function run(p,paths,openings=null,options={}){
    validateRetirement(p);
    const n=paths.length,years=p.end-p.age,trace=options.trace!==false;
    if(!n||(openings&&openings.length!==n))throw Error('The opening balances must match the retirement paths.');
    const bills=options.bills;
    if(bills&&(!Array.isArray(bills)||bills.length!==years*12||Array.from(bills).some(x=>!Number.isFinite(x)||x<0)))
      throw Error('Check the monthly retirement bills.');
    if(bills&&(trace||p.expense))throw Error('Use custom bills only in the integrated comparison.');
    const factors=monthlyFactors(p),cash=[],income=[],purchases=[],topups=[],missMonths=[],finals=[];
    const start=Array.from({length:years},(_,i)=>p.spend*(1+p.inflation/100)**i);
    const rows=trace?start.map((spend,i)=>({age:p.age+i+1,spend,misses:0,balances:[],gaps:0})):[];
    let failed=0;
    for(let k=0;k<n;k++){
      const account=openings?openings[k]:p;
      if(!account||![account.cash,account.annuity].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid opening account.');
      const monthly=account.annuity*p.payout/1200+p.pension;
      let balance=account.cash,miss=0,pv=0,discount=1;
      cash.push(balance);income.push(monthly);purchases.push(account.annuity);
      for(let y=0;y<years;y++){
        const sequence=factors(y===0&&options.firstYear?options.firstYear:paths[k][y]);
        const bill=p.expense&&y+1===p.when?p.expense:0;
        const normal=Math.max(0,start[y]-monthly);
        for(let m=0;m<12;m++){
          const due=bills?Math.max(0,bills[12*y+m]-monthly):m===0&&bill?Math.max(0,start[y]+bill-monthly):normal;
          pv+=due*discount;
          const gap=Math.max(0,due-balance);
          if(gap>1e-6){
            if(!miss)miss=12*y+m+1;
            if(trace)rows[y].gaps+=gap;
          }
          balance=Math.max(0,balance-due)*sequence[m];
          discount/=sequence[m];
        }
        if(trace){rows[y].balances.push(balance);if(miss)rows[y].misses++;}
      }
      if(miss){failed++;missMonths.push(miss);}
      if(options.outcomes)options.outcomes.push(!miss);
      topups.push(miss?Math.max(0,pv-account.cash):0);
      finals.push(balance);
    }
    const annual=rows.map((v,i)=>({age:v.age,spend:v.spend,expense:i+1===p.when?p.expense:0,
      ...band(v.balances),funded:n-v.misses,meanGap:v.gaps/n}));
    topups.sort((a,b)=>a-b);
    const extra=topups[Math.ceil(.9*n)-1];
    return {n,hits:n-failed,share:(n-failed)/n,rows:annual,opening:band(cash),purchase:band(purchases),
      income:band(income),final:band(finals),extra:Math.max(0,Math.ceil(extra-1e-7)),
      firstMiss:failed?Math.ceil(band(missMonths).mid):null};
  }
  function compare(p,paths,openings,crisis){
    const z=run(p,paths,openings);
    const trial=(change,firstYear)=>run({...p,...change},paths,openings,{firstYear,trace:false});
    const lower=Math.max(1,Math.round(p.spend*.9));
    const tests=[['As entered',z],['Spend ₹'+lower+' monthly initially',trial({spend:lower})]];
    if(p.inflation<=18)tests.push(['Inflation +2 points',trial({inflation:p.inflation+2})]);
    if(crisis)tests.push(['2008 in year one',trial({},crisis)]);
    return {...z,tests:tests.map(([name,v])=>({name,share:v.share,median:v.final.mid,extra:v.extra}))};
  }
  const api={seed,sources,defaults,epf,depositDates,deposit,run,compare,validateRetirement};
  if(typeof module!=='undefined')module.exports=api;else root.LakshyaIncome=api;
})(globalThis);