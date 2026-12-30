/* Deterministic monthly goal funding on top of the household cash ledger. */
(function(root){
  'use strict';
  const H=typeof module==='undefined'?root.Household:require('./household');
  const sum=values=>values.reduce((a,b)=>a+b,0);
  function valid(v,max=1e9){return Number.isInteger(v)&&v>=0&&v<=max;}
  function serial(s){
    if(typeof s!=='string'||!/^\d{4}-(0[1-9]|1[012])$/.test(s))throw Error('Enter dates as year and month.');
    return +s.slice(0,4)*12+Number(s.slice(5))-1;
  }
  function date(start,i){
    const n=serial(start)+i;
    return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0');
  }
  function example(start){
    return {cap:24000,rate:4,goals:[
      {name:'Course fees',due:date(start,11),target:180000,saved:30000},
      {name:'Vehicle',due:date(start,29),target:360000,saved:40000},
      {name:'Home deposit',due:date(start,59),target:900000,saved:100000}
    ],events:[]};
  }
  function validate(h,c){
    const start=serial(h.start);
    if(!valid(c.cap)||!Number.isFinite(c.rate)||c.rate<0||c.rate>20)
      throw Error('Use a whole monthly limit up to ₹100 crore and an annual return from 0% to 20%.');
    if(!Array.isArray(c.goals)||c.goals.length<1||c.goals.length>10)
      throw Error('Enter between one and ten goals.');
    const seen=new Set();
    const goals=c.goals.map((g,index)=>{
      const name=String(g.name??'').trim(),key=name.toLowerCase(),end=serial(g.due)-start;
      if(!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .()&’'-]{0,39}$/u.test(name)||seen.has(key))
        throw Error('Give each goal a unique name of up to 40 characters, starting with a letter or number.');
      if(end<0||end>=480)throw Error('Each deadline must fall within 40 years from the first budget month.');
      if(!valid(g.target,1e10)||!g.target||!valid(g.saved,1e10)||g.saved>g.target)
        throw Error('Use whole rupees, a target from ₹1 to ₹1,000 crore and savings up to that target.');
      seen.add(key);
      return {name,index,end,due:g.due,target:g.target,saved:g.saved};
    });
    const months=1+Math.max(...goals.map(g=>g.end));
    if(!Array.isArray(c.events)||c.events.length>24)throw Error('Use up to 24 cash changes.');
    const events=Array.from({length:months},()=>({home:0,bonus:0}));
    for(const e of c.events){
      const i=serial(e.date)-start;
      if(i<0||i>=months||!['expense','bonus','pay'].includes(e.kind)||!valid(e.amount,1e8))
        throw Error('Enter a cash change within the goal period, from ₹0 to ₹10 crore.');
      const r=events[i];
      if(e.kind==='pay'){
        if(r.base!==undefined)throw Error('Use one replacement salary per month.');
        r.base=e.amount;
      }else if(e.kind==='expense')r.home+=e.amount;
      else r.bonus+=e.amount;
    }
    let salary=h.pay;
    events.forEach((r,i)=>{
      if(i&&i%12===0)salary*=1+h.raise/100;
      salary=r.base??salary;
      r.salary=salary;
    });
    return {goals,months,events};
  }
  function scenario(h,c,fd,input,priority){
    const {months,events}=input;
    const goals=input.goals.map(g=>({...g,balance:g.saved,paid:0,earnings:0}));
    const ordered=goals.slice().sort((a,b)=>a.end-b.end||a.index-b.index);
    const rate=Math.expm1(Math.log1p(c.rate/100)/12);
    const ledger=[];
    const allocation={
      months,
      ask(i){
        const requests=goals.map(g=>{
          if(i>g.end)return 0;
          const n=g.end-i+1;
          // Equal end-of-month deposits for the remaining periods, recalculated after cuts.
          const factor=rate?Math.expm1(n*Math.log1p(rate))/rate:n;
          const need=(g.target-g.balance*(1+rate*factor))/factor;
          return Math.max(0,need);
        });
        const need=sum(requests);
        ledger.push({need,requests});
        return Math.min(c.cap,need);
      },
      post(i,funded){
        const row=ledger[i];
        let left=funded;
        const deposits=goals.map(()=>0),balances=goals.map(g=>g.balance);
        let withdrawals=0;
        for(const g of ordered){
          if(i>g.end)continue;
          const interest=g.balance*rate;
          const requested=row.requests[g.index];
          const add=priority?Math.min(left,requested):row.need?funded*requested/row.need:0;
          left=Math.max(0,left-add);
          deposits[g.index]=add;
          g.earnings+=interest;g.paid+=add;
          g.balance+=interest+add;
          if(i===g.end){
            g.value=g.balance;
            g.withdrawn=Math.min(g.target,g.value);
            withdrawals+=g.withdrawn;
            g.gap=Math.max(0,g.target-g.value);
            g.balance-=g.withdrawn;
          }
          balances[g.index]=g.balance;
        }
        Object.assign(row,{deposits,balances,withdrawals});
      }
    };
    const budget=H.ledger(h,[],fd,events,allocation);
    const rows=budget.rows.map((r,i)=>({...r,...ledger[i],bonus:events[i].bonus,
      capped:ledger[i].need-r.requested,limited:r.requested-r.one}));
    return {goals,rows,cash:budget.cash,arrears:budget.arrears,firstGap:budget.firstGap,
      met:goals.filter(g=>g.gap<.005).length,shortfall:sum(goals.map(g=>g.gap)),
      firstCap:rows.find(r=>r.capped>.005)?.date,firstCut:budget.firstCut};
  }
  function compare(h,c,fd=null){
    const input=validate(h,c);
    return {priority:scenario(h,c,fd,input,true),shared:scenario(h,c,fd,input,false)};
  }
  function csv(h,c,results,linked){
    const out=[['Lakshya','Multi-goal monthly budget before tax'],['Monthly cap INR',c.cap,'Annual return %',c.rate],
      ['Linked deposit',linked?'Yes':'No'],...H.inputRows(h),['Cash change','Date','INR'],
      ...c.events.map(e=>[e.kind,e.date,e.amount])];
    for(const [strategy,z] of Object.entries(results)){
      out.push([strategy,'Goal','Deadline','Target','Saved','Deposits','Growth','Withdrawn','Shortfall','Residual'],
        ...z.goals.map(g=>[strategy,g.name,g.due,g.target,g.saved,g.paid,g.earnings,g.withdrawn,g.gap,g.balance]),
        ['Month','Opening cash','Pay','Bonus','Deposit receipts','Regular costs','One-off costs','Paid living','EMI paid',
         'Overdue paid','Arrears','Reserve','Needed','Cap reduction','Cash reduction','Funded','Goal withdrawals','Closing cash','Unpaid this month',
         ...z.goals.map(g=>g.name+' deposit'),...z.goals.map(g=>g.name+' balance')],
        ...z.rows.map(r=>[r.date,r.opening,r.salary,r.bonus,r.transfer,r.regular,r.home,r.paidLiving,r.paidEMI,
          r.catchUp,r.arrears,r.floor,r.need,r.capped,r.limited,r.one,r.withdrawals,r.cash,r.gap,...r.deposits,...r.balances]));
    }
    return out;
  }
  const api={compare,csv,date,example};
  if(typeof module!=='undefined')module.exports=api;else root.GoalBudget=api;
})(globalThis);
