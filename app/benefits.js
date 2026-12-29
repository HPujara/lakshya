/* One dated scenario at a time. Keep annual contributions separate from exit proceeds. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const costs=node?require('./costs'):root.LakshyaCosts;
  const products=node?require('./products'):root.LakshyaProducts;
  const limits=Object.freeze({shared:150000,personal:50000,employee:.10,employer:.14,
    exemptNps:.60,service:5,regulations:'https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf#page=31'});
  function amount(n,minimum=0){
    if(!Number.isSafeInteger(n)||n<minimum||n>1e9)throw Error('Use whole rupees within the stated range.');
    return n;
  }
  function deductions({salary,other,own,employer,sector}){
    amount(salary,1);amount(other);amount(own);amount(employer);
    if(!['private','government'].includes(sector))throw Error('Select the employer type.');
    // Allocate each personal rupee once. Use the dedicated allowance first.
    const extra=Math.min(own,limits.personal);
    const sharedOther=Math.min(other,limits.shared);
    const sharedNps=Math.min(limits.shared-sharedOther,salary*limits.employee,own-extra);
    const oldEmployer=Math.min(employer,salary*(sector==='private'?limits.employee:limits.employer));
    const newEmployer=Math.min(employer,salary*limits.employer);
    return {sharedOther,sharedNps,extra,oldEmployer,newEmployer,
      oldTotal:sharedOther+sharedNps+extra+oldEmployer,newTotal:newEmployer,
      oldUnused:limits.shared-sharedOther-sharedNps,oldUnclaimed:own-extra-sharedNps};
  }
  function withdrawal({date,kind,balance,rate,service}){
    costs.taxYear(date);amount(balance,1);
    let cash=balance,annuity=0,exempt=balance;
    if(kind==='epf'){
      if(!Number.isInteger(service)||service<limits.service||service>65)
        throw Error('This EPF example requires 5–65 completed years of continuous service. A shorter period needs a separate eligibility check.');
    }else if(kind==='nps'){
      // Normal All Citizen exit on turning 60. The maximum cash option depends on corpus.
      const exit=products.pensionExit('products',balance,30,30,0);
      cash=exit.cash;annuity=exit.annuity;
      exempt=Math.min(cash,balance*limits.exemptNps);
    }else if(kind!=='ppf')throw Error('Choose a supported exit.');
    const taxable=cash-exempt;
    const baseTax=taxable*(kind==='nps'?costs.marginalRate(rate):0);
    const cess=baseTax*costs.rules.cess,tax=baseTax+cess;
    return {cash,annuity,exempt,taxable,baseTax,cess,tax,net:cash-tax};
  }
  const api={limits,deductions,withdrawal};
  if(node)module.exports=api;
  else root.LakshyaBenefits=api;
})(globalThis);
