/* Shared historical comparisons. Calendar labels are distinct from trading dates. */
(function(root){
  'use strict';
  function period(rows,from,to){
    const a=rows.findIndex(r=>r.date.slice(0,7)===from),b=rows.findIndex(r=>r.date.slice(0,7)===to);
    if(a<0||b<a)throw Error('Choose months within the available history.');
    const slice=rows.slice(a,b+1);
    for(const [i,r] of slice.entries()){
      const date=new Date(from+'-01T00:00:00Z');
      date.setUTCMonth(date.getUTCMonth()+i);
      if(!Number.isFinite(+date)||date.toISOString().slice(0,7)!==r.date.slice(0,7))
        throw Error('Missing or repeated month in the history.');
    }
    return slice;
  }
  function pairs(s,key){
    if(key==='gold')return s.gold.slice(1).map((p,i)=>{
      const last=s.gold[i];
      if(![p.bees,p.hdfc,last.hdfc,last.bees].every(x=>Number.isFinite(x)&&x>0))throw Error('Check ETF prices.');
      return {date:p.date,a:100*(p.bees/last.bees-1),b:100*(p.hdfc/last.hdfc-1),p:p.bees,q:p.hdfc};
    });
    if(!Object.hasOwn(s.labels,key))throw Error('Choose a published benchmark.');
    return s.debt.map(r=>({date:r.date,a:r.gilt,b:r[key].pct,p:r[key].ytm,q:r[key].duration,dashboard:r.dashboard}));
  }
  function compare(s,key,from,to){
    const gold=key==='gold',names=gold?['GOLDBEES','HDFCGOLD']:['SBI Gilt Fund',s.labels[key]];
    const list=period(pairs(s,key),from,to);
    let left=100,right=100;
    const rows=list.map(r=>{
      if(![r.a,r.b].every(x=>Number.isFinite(x)&&x> -100)||![r.p,r.q].every(x=>Number.isFinite(x)&&x>0))
        throw Error('Invalid reference values.');
      left*=1+r.a/100;right*=1+r.b/100;
      return {...r,left,right,gap:r.a-r.b};
    });
    const widest=rows.reduce((a,b)=>Math.abs(a.gap)>=Math.abs(b.gap)?a:b);
    const hashes=gold?[s.beesHash,s.hdfcHash]:[s.giltHash,s.bondHash];
    const fields=gold?['GOLDBEES close INR','HDFCGOLD close INR']:['Index yield %','Modified duration years','Dashboard date'];
    const csv=[['Lakshya',gold?'Gold ETF price changes':'Gilt fund NAV and index total returns'],
      ...names.map((name,i)=>[name,'SHA-256',hashes[i]]),
      ['Trading date',...names.map(n=>n+' %'),'Difference pp',...names.map(n=>n+' per 100 INR'),...fields],
      ...rows.map(r=>[r.date,r.a,r.b,r.gap,r.left,r.right,r.p,r.q,...(gold?[]:[r.dashboard])])];
    return {rows,widest,left,right,gold,names,csv};
  }
  const api={period,pairs,compare};
  if(typeof module!=='undefined')module.exports=api;else root.Benchmarks=api;
})(globalThis);
