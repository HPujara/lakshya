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
  function ledger(h,schedule,fd,events=null){
    const start=month(h.start),n=schedule.length*12;
    for(const [k,max] of Object.entries({pay:1e8,raise:25,spend:1e8,rise:25,people:30,perHead:1e8,loan:1e9,
      apr:40,months:480,cash:1e9,reserve:36,loss:480,off:480})){
      if(!Number.isFinite(h[k])||h[k]<0||h[k]>max||(!['apr','raise','rise'].includes(k)&&!Number.isInteger(h[k])))throw Error('Check household input '+k+'.');
    }
    if(h.loan&&!h.months)throw Error('Set a positive loan term.');
    if(h.off&&(!h.loss||h.loss>n))throw Error('Choose a pay interruption start within the budget horizon.');
    const incoming=new Map();
    if(fd){
      if(fd.opened.slice(0,7)>h.start)throw Error('Link an existing deposit opened by the first budget month.');
      const add=(date,value)=>{const k=date.slice(0,7);if(value>0&&k>=h.start)incoming.set(k,(incoming.get(k)||0)+value);};
      for(const e of fd.access?.events||[])add(e.date,e.cash);
      add(fd.last.date,fd.access?fd.access.balance:fd.last.balance);
      if(!incoming.size)throw Error('This deposit closed before the first budget month.');
    }
    const rate=h.apr/1200,emi=!h.loan?0:rate?h.loan*rate/(-Math.expm1(-h.months*Math.log1p(rate))):h.loan/h.months;
    let loan=h.loan,cash=h.cash,unpaid=0,missed=0,receipts=0,firstGap=null,firstCut=null;
    const rows=[];
    let arrears=0,fullCash=h.cash,extra=0,tightest=null;
    for(let i=0;i<n;i++){
      const date=label(start+i),year=Math.floor(i/12),plan=schedule[year];
      const event=events?.[i];
      const salary=event?.noPay||h.off&&i+1>=h.loss&&i+1<h.loss+h.off?0:h.pay*(1+h.raise/100)**year;
      const regular=(h.spend+h.people*h.perHead)*(event?.price??(1+h.rise/100)**year);
      const home=event?.home??0,medical=event?.medical??0;
      const living=regular+home+medical;
      const interest=loan*rate,payment=i+1>=h.months?loan+interest:Math.min(loan+interest,emi);
      loan=Math.max(0,loan+interest-payment);
      const transfer=incoming.get(date)||0,opening=cash;
      // The scheduled principal follows the contract. Track missed instalments
      // separately, with no late fees or additional interest on the overdue sum.
      const available=opening+salary+transfer;
      const paidEMI=Math.min(payment,available);
      const catchUp=Math.min(arrears,available-paidEMI);
      arrears=arrears-catchUp+(payment-paidEMI);
      const balance=available-living-payment-catchUp;
      const gap=Math.max(0,-balance),floor=h.reserve*(regular+payment+(event?.mortgage??0));
      const requested=i%12<12-plan.activeMonths?0:plan.one+plan.two;
      fullCash+=salary+transfer-living-payment-requested;
      if(floor-fullCash>extra){extra=floor-fullCash;tightest=date;}
      const invested=Math.min(requested,Math.max(0,balance-floor));
      const one=requested?invested*plan.one/requested:0,two=invested-one;
      const retirement=Math.min(event?.saving??0,Math.max(0,balance-invested-floor));
      cash=Math.max(0,balance)-invested-retirement;
      if(gap>.005)firstGap??=date;
      if(requested-invested>.005)firstCut??=date;
      receipts+=transfer;missed+=requested-invested;unpaid+=gap;
      const paidLiving=Math.min(living,Math.max(0,available-paidEMI-catchUp));
      rows.push({date,opening,salary,transfer,living,paidLiving,interest,payment,paidEMI,catchUp,arrears,loan,floor,requested,one,two,gap,cash,
        ...(events?{regular,home,medical,retirement}: {})});
    }
    return {rows,emi,unpaid,missed,firstGap,firstCut,receipts,cash,loan,arrears,extra:Math.ceil(extra-1e-7)||0,tightest};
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
  const api={defaults,ledger,assess};
  if(typeof module!=='undefined')module.exports=api;else root.Household=api;
})(globalThis);
