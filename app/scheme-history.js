/* Historical rate replay and a standard, capped EPF payroll illustration. */
(function(root){
  'use strict';
  // Effective month and annual rate in hundredths of one percent.
  const schedules={
    ppf:[['2016-04',810],['2016-10',800],['2017-04',790],['2017-07',780],['2018-01',760],
      ['2018-10',800],['2019-07',790],['2020-04',710]],
    ssy:[['2016-04',860],['2016-10',850],['2017-04',840],['2017-07',830],['2018-01',810],
      ['2018-10',850],['2019-07',840],['2020-04',760],['2023-04',800],['2024-01',820]]
  };
  function savings(key,from,to,monthly){
    if(!Object.hasOwn(schedules,key)||!Number.isInteger(from)||!Number.isInteger(to)||from<2016||to>2025||from>to)
      throw Error('Choose full financial years between April 2016 and March 2026.');
    if(!Number.isInteger(monthly)||monthly<500||monthly>12500||monthly%50)
      throw Error('Enter ₹500 to ₹12,500 per month in multiples of ₹50.');
    const rows=[],annual=[];
    let early=0,late=0,paid=0;
    for(let year=from;year<=to;year++){
      let a=0,b=0;
      for(let m=0;m<12;m++){
        const month=(year+Math.floor((m+3)/12))+'-'+String((m+3)%12+1).padStart(2,'0');
        const bp=schedules[key].filter(([since])=>since<=month).at(-1)[1];
        const e=early+monthly,l=late;
        a+=e*bp;b+=l*bp;
        const first=m===11?Math.round(a/120000):0,second=m===11?Math.round(b/120000):0;
        paid+=monthly;early=e+first;late=l+monthly+second;
        rows.push({month,rate:bp/100,e,l,first,second,paid,early,late});
        if(m===11)annual.push({year,paid,first,second,early,late});
      }
    }
    const label=key==='ppf'?'Public Provident Fund':'Sukanya Samriddhi';
    const csv=[['Lakshya',label,'Monthly deposit INR',monthly,'Illustration before withdrawals'],
      ['Month','Rate %','Day 5 eligible','Day 15 eligible','Day 5 credited','Day 15 credited','Total paid','Day 5 balance','Day 15 balance'],
      ...rows.map(r=>[r.month,r.rate,r.e,r.l,r.first,r.second,r.paid,r.early,r.late])];
    return {label,rows,annual,paid,early,late,csv};
  }

  function payroll(wage,age,membership){
    if(!Number.isInteger(wage)||wage<=0||wage>1e7||!Number.isInteger(age)||age<18||age>80)
      throw Error('Enter whole monthly PF wages between ₹1 and ₹1 crore and an age from 18 to 80.');
    const initial=membership==='new';
    if(!initial&&!['eps','epf'].includes(membership))throw Error('Choose an enrolment history.');
    if(initial&&wage>15000)return {review:true,reason:'Joining wages exceed ₹15,000. Confirm enrolment and any joint option with payroll before entering passbook amounts.'};
    const basis=Math.min(wage,15000),pension=membership!=='epf'&&age<58;
    const employee=Math.round(basis*12/100);
    const eps=pension?Math.round(basis*833/10000):0;
    const employer=employee-eps;
    return {review:false,basis,employee,employer,eps,total:employee+employer,
      reason:age>=58?'This example stops EPS diversion at age 58. Confirm any deferred pension arrangements.':
        pension?'Includes the standard EPS share of the employer contribution.':'Uses the EPF-only membership you selected.'};
  }
  const api={savings,payroll};
  if(typeof module!=='undefined')module.exports=api;else root.SchemeHistory=api;
})(globalThis);
