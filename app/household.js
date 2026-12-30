/* Monthly affordability and transfers. The goal engine prices actual deposits. */
(function(root){
  'use strict';
  const L=typeof module==='undefined'?root.Lab:require('./engine');
  const defaults={start:'2027-01',pay:85000,raise:5,spend:44000,rise:6,people:1,perHead:4000,
    loan:500000,apr:9,months:60,cash:200000,reserve:3,loss:0,off:0};
  function month(s){
    if(typeof s!=='string'||!/^\d{4}-(0[1-9]|1[012])$/.test(s)||s<'1900-01'||s>'2099-12')throw Error('Check the first budget month.');
    return +s.slice(0,4)*12+Number(s.slice(5))-1;
  }
  const label=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
  function contracts(h){
    const extras=h.loans===undefined?[]:h.loans;
    if(!Array.isArray(extras)||extras.length>5)throw Error('Enter at most five additional loans.');
    return [{loan:h.loan,apr:h.apr,months:h.months},...extras].map((l,i)=>{
      if(!l||!Number.isInteger(l.loan)||l.loan<(i?1:0)||l.loan>1e9||
         !Number.isInteger(l.months)||l.months<(i||l.loan?1:0)||l.months>480||
         !Number.isFinite(l.apr)||l.apr<0||l.apr>40)
        throw Error('Check principal, rate and months for loan '+(i+1)+'.');
      if(l.reset!=null&&l.reset!==0&&(!Number.isInteger(l.reset)||l.reset<2||l.reset>l.months||
        !Number.isFinite(l.next)||l.next<0||l.next>40))
        throw Error('Choose a reset month from 2 through the last payment and a rate of 0–40% for loan '+(i+1)+'.');
      let principal=l.loan,rate,emi;
      const periods=[];
      for(let n=1;n<=l.months&&l.loan;n++){
        if(n===1||l.reset===n){
          rate=(n===1?l.apr:l.next)/1200;
          const left=l.months-n+1;
          emi=rate?principal*rate/(-Math.expm1(-left*Math.log1p(rate))):principal/left;
        }
        const interest=principal*rate;
        const payment=n===l.months?principal+interest:Math.min(principal+interest,emi);
        principal=Math.max(0,principal+interest-payment);
        periods.push({payment,interest,principal});
      }
      return {id:i+1,periods,arrears:0,original:l.loan,paid:0};
    });
  }
  function inputRows(h){
    const {loans=[],...base}=h;
    return [...Object.entries(base),...loans.flatMap((l,i)=>['loan','apr','months','reset','next'].map(k=>['Loan '+(i+2)+' '+k,l[k]??0]))];
  }
  function totals(loans,i){
    let payment=0,interest=0,principal=0;
    for(const l of loans){
      const row=l.periods[i];
      if(row){payment+=row.payment;interest+=row.interest;principal+=row.principal;}
    }
    return {payment,interest,principal};
  }
  function ledger(h,schedule,fd,events=null,allocation=null){
    const start=month(h.start),n=allocation?.months??schedule.length*12;
    for(const [k,max] of Object.entries({pay:1e8,raise:25,spend:1e8,rise:25,people:30,perHead:1e8,loan:1e9,
      apr:40,months:480,cash:1e9,reserve:36,loss:480,off:480})){
      if(!Number.isFinite(h[k])||h[k]<0||h[k]>max||(!['apr','raise','rise'].includes(k)&&!Number.isInteger(h[k])))throw Error('Check household input '+k+'.');
    }
    if(h.loan&&!h.months)throw Error('Set a positive loan term.');
    if(h.off&&(!h.loss||h.loss>(allocation?480:n)))throw Error('Choose a pay interruption start within the budget horizon.');
    const incoming=new Map();
    if(fd){
      if(fd.opened.slice(0,7)>h.start)throw Error('Link an existing deposit opened by the first budget month.');
      const add=(date,value)=>{const k=date.slice(0,7);if(value>0&&k>=h.start)incoming.set(k,(incoming.get(k)||0)+value);};
      for(const e of fd.access?.events||[])add(e.date,e.cash);
      add(fd.last.date,fd.access?fd.access.balance:fd.last.balance);
      if(!incoming.size)throw Error('This deposit closed before the first budget month.');
    }
    const loans=contracts(h),emi=totals(loans,0).payment;
    for(const l of loans)l.lastDate=l.periods.length?label(start+l.periods.length-1):null;
    let loan=h.loan,cash=h.cash,unpaid=0,missed=0,receipts=0,firstGap=null,firstCut=null;
    const rows=[];
    let arrears=0,fullCash=h.cash,extra=0,tightest=null;
    for(let i=0;i<n;i++){
      const date=label(start+i),year=Math.floor(i/12),plan=schedule[year];
      const event=events?.[i];
      const salary=event?.noPay||h.off&&i+1>=h.loss&&i+1<h.loss+h.off?0:(event?.salary??h.pay*(1+h.raise/100)**year);
      const regular=(h.spend+h.people*h.perHead)*(event?.price??(1+h.rise/100)**year);
      const home=event?.home??0,medical=event?.medical??0;
      const living=regular+home+medical;
      const {interest,payment,principal}=totals(loans,i);
      loan=principal;
      const transfer=incoming.get(date)||0,opening=cash;
      // The scheduled principal follows the contract. Track missed instalments
      // separately, with no late fees or additional interest on the overdue sum.
      const available=opening+salary+transfer+(event?.bonus??0);
      const paidEMI=Math.min(payment,available);
      const catchUp=Math.min(arrears,available-paidEMI);
      let now=paidEMI,back=catchUp;
      for(const l of loans){
        const due=l.periods[i]?.payment??0;
        const current=Math.min(due,now),late=Math.min(l.arrears,back);
        l.paid+=current+late;l.arrears=(l.arrears-late)+(due-current);
        now-=current;back-=late;
      }
      arrears=loans.reduce((s,l)=>s+l.arrears,0);
      const balance=available-living-payment-catchUp;
      const gap=Math.max(0,-balance),floor=h.reserve*(regular+payment+(event?.mortgage??0));
      const requested=allocation?allocation.ask(i):i%12<12-plan.activeMonths?0:plan.one+plan.two;
      fullCash+=salary+transfer+(event?.bonus??0)-living-payment-requested;
      if(floor-fullCash>extra){extra=floor-fullCash;tightest=date;}
      const invested=Math.min(requested,Math.max(0,balance-floor));
      if(allocation)allocation.post(i,invested);
      const one=allocation?invested:requested?invested*plan.one/requested:0,two=invested-one;
      const retirement=Math.min(event?.saving??0,Math.max(0,balance-invested-floor));
      cash=Math.max(0,balance)-invested-retirement;
      if(gap>.005)firstGap??=date;
      if(requested-invested>.005)firstCut??=date;
      receipts+=transfer;missed+=requested-invested;unpaid+=gap;
      const paidLiving=Math.min(living,Math.max(0,available-paidEMI-catchUp));
      rows.push({date,opening,salary,transfer,living,paidLiving,interest,payment,paidEMI,catchUp,arrears,loan,floor,requested,one,two,gap,cash,
        ...(events?{regular,home,medical,retirement}: {})});
    }
    return {rows,loans,emi,unpaid,missed,firstGap,firstCut,receipts,cash,loan,arrears,extra:Math.ceil(extra-1e-7)||0,tightest};
  }
  function assess(h,p,second,first,draws,fd){
    const z=ledger(h,L.familySchedule(p,second,first),fd);
    const simulate=(config,key)=>{
      const outcomes=[],payments=z.rows.slice(0,12*config.years).map(r=>r[key]);
      L.run(config,draws,false,null,Math.max(1,p.years-1),{payments,outcomes});
      return outcomes;
    };
    const a=simulate(p,'one'),b=simulate({...p,...second,expense:0,stop:p.shockYear>second.years?0:p.stop},'two');
    return {...z,both:a.filter((ok,i)=>ok&&b[i]).length,n:a.length};
  }
  const api={defaults,ledger,assess,inputRows,totals};
  if(typeof module!=='undefined')module.exports=api;else root.Household=api;
})(globalThis);
