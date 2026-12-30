/* Indian resident individual, new regime, limited 2026–27 comparison. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.LakshyaCosts:require('./costs');
  function slabs(amount){
    if(!Number.isFinite(amount)||amount<0||amount>5e6)throw Error('Enter ordinary taxable income between ₹0 and ₹50 lakh.');
    const bands=[0,5,10,15,20,25,30].map((rate,i)=>{
      const base=Math.min(Math.max(amount-i*400000,0),i===6?Infinity:400000);
      return {rate,base,tax:base*rate/100};
    });
    return {bands,tax:bands.reduce((s,b)=>s+b.tax,0)};
  }
  function settle(ordinary,es,el,other){
    const normal=slabs(ordinary);
    const total=ordinary+es+el+other;
    if(total>5e6)throw Error('This case exceeds ₹50 lakh and may need surcharge calculations.');
    if(ordinary<400000&&(es+el+other)>0)
      throw Error('Special gains with ordinary income below ₹4 lakh require a separate basic exemption calculation.');
    const excluded=Math.min(el,C.rules.exclusion);
    const special=es*C.rules.shortRate+(el-excluded+other)*C.rules.longRate;
    const pre=normal.tax+special;
    const rebate=Math.min(normal.tax,total<=1200000?60000:Math.max(0,pre-(total-1200000)));
    const cess=(pre-rebate)*C.rules.cess;
    return {total,normal,special,rebate,excluded,cess,tax:pre-rebate+cess};
  }
  function annual(income,items,prior=[]){
    const valid=v=>Number.isFinite(v)&&Math.abs(v)<=1e9;
    const base=settle(income,0,0,0);
    if(!Array.isArray(items)||items.length>36||!Array.isArray(prior)||prior.length>8)
      throw Error('Use up to 36 holding summaries and eight prior loss years.');
    const amounts={ordinary:0,eqShort:0,otherLong:0,eqLong:0};
    const current={year:2026,st:0,lt:0};
    for(const row of items){
      if(!row||!['equity','gold','debt'].includes(row.kind)||!valid(row.st)||!valid(row.lt))
        throw Error('Each holding needs a type and two signed gain amounts. Enter zero for none.');
      const eq=row.kind==='equity';
      amounts[eq?'eqShort':'ordinary']+=Math.max(0,row.st);
      amounts[eq?'eqLong':'otherLong']+=Math.max(0,row.lt);
      current.st+=Math.max(0,-row.st);current.lt+=Math.max(0,-row.lt);
    }
    const seen=new Set();
    for(const p of prior){
      if(!p||!Number.isInteger(p.year)||p.year<2018||p.year>2025||seen.has(p.year)||
          ![p.st,p.lt].every(v=>valid(v)&&v>=0))
        throw Error('Use one row per loss year from 2018–19 to 2025–26, with nonnegative eligible losses.');
      seen.add(p.year);
    }
    const ledger=[current,...[...prior].sort((a,b)=>a.year-b.year)].map(p=>{
      const r={...p,leftST:p.st,leftLT:p.lt,offsets:[]};
      function use(source,key){
        const n=Math.min(r[source],amounts[key]);
        if(n>0)r.offsets.push([source==='leftST'?'Short':'Long',key,n]);
        r[source]-=n;amounts[key]-=n;
      }
      for(const k of ['otherLong','eqLong'])use('leftLT',k);
      for(const k of ['ordinary','eqShort','otherLong','eqLong'])use('leftST',k);
      return r;
    });
    const final=settle(income+amounts.ordinary,amounts.eqShort,amounts.eqLong,amounts.otherLong);
    const change=final.tax-base.tax;
    const netGain=items.reduce((a,b)=>a+b.st+b.lt,0);
    const expires=ledger.filter(r=>r.year===2018).reduce((a,r)=>a+r.leftST+r.leftLT,0);
    const carry=ledger.reduce((a,r)=>a+r.leftST+r.leftLT,0)-expires;
    const csv=[['2026-27 resident individual','New regime estimate before final rounding','INR'],
      ['Taxable ordinary income',income],['Holding','Type','Short gain','Long gain'],
      ...items.map((r,i)=>[i+1,r.kind,r.st,r.lt]),
      ['Loss FY starting','Short','Long','Unused short','Unused long','Last eligible FY starts'],
      ...ledger.map(r=>[r.year,r.st,r.lt,r.leftST,r.leftLT,r.year+8]),
      ['Loss FY','Term','Gain bucket','Offset'],...ledger.flatMap(r=>r.offsets.map(v=>[r.year,...v])),
      ...Object.entries(amounts),['Equity exclusion',final.excluded],['Ordinary tax',final.normal.tax],
      ['Special rates',final.special],['Rebate',final.rebate],['Cess',final.cess],
      ['Base tax',base.tax],['Combined tax',final.tax],['Change in tax',change],['Gain after incremental tax',netGain-change],
      ['Unused expiring',expires],['Potential carry',carry],['Law',C.rules.law]];
    return {amounts,ledger,base,final,netGain,change,expires,carry,csv};
  }
  const api={annual,slabs};
  if(typeof module==='undefined')root.YearTax=api;else module.exports=api;
})(globalThis);
