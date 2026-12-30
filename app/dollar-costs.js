'use strict';
function dollarCosts(source,from,to,usd){
  if(!Number.isInteger(usd)||usd<1||usd>1e6)throw Error('Enter a whole monthly amount between $1 and $1,000,000.');
  const a=source.months.findIndex(r=>r[0]===from),b=source.months.findIndex(r=>r[0]===to);
  if(a<0||b<a)throw Error('Select an ordered pair of months.');
  const base=source.months[a][1],annual=new Map();
  let previous,total=0,highest;
  const rows=source.months.slice(a,b+1).map(([month,rate])=>{
    const y=+month.slice(0,4),m=+month.slice(5),idx=y*12+m;
    if(!/^\d{4}-(0[1-9]|1[012])$/.test(month)||!Number.isFinite(rate)||rate<=0||
       (previous!==undefined&&idx!==previous+1))throw Error('Check for missing months or rates.');
    previous=idx;
    const expense=usd*rate,delta=expense-usd*base;
    total+=expense;
    if(!highest||rate>highest.rate)highest={rate,month,expense};
    const year=annual.get(y)||[y,0,0,0];
    year[1]++;year[2]+=expense;year[3]+=delta;annual.set(y,year);
    return [month,rate,usd,expense,delta,total];
  });
  const budget=rows.length*usd*base,years=[...annual.values()];
  const csv=[['Monthly average INR per USD','EXINUS',source.source],['SHA-256',source.sha256],
    ['Monthly USD',usd,'Base rate',base,'Budget INR',budget,'Estimated cost INR',total],
    ['Month','INR per USD','USD','Cost INR','Difference from opening rate INR','Cumulative cost INR'],...rows];
  return {rows,years,budget,total,difference:total-budget,highest,csv};
}
if(typeof module!=='undefined')module.exports=dollarCosts;

function initDollarCosts(){
  const source=data.references.fx;
  const a=$('fxStart'),b=$('fxEnd'),bill=$('fxBill'),save=$('fxSave'),status=$('fxStatus'),result=$('fxDetails');
  for(const [month] of source.months)for(const element of [a,b])element.add(new Option(month,month));
  a.value='2023-01';b.value=source.months.at(-1)[0];
  $('fxJump').onclick=()=>{
    $('fxHistory').scrollIntoView();
    $('fxHistory').querySelector('h2').focus({preventScroll:true});
  };
  const money=v=>v.toLocaleString('en-IN',{style:'currency',currency:'INR'});
  function draw(){
    for(const opt of a.options)opt.disabled=opt.value>b.value;
    for(const opt of b.options)opt.disabled=opt.value<a.value;
    save.disabled=true;save.onclick=null;result.replaceChildren();
    let z;
    try{z=dollarCosts(source,a.value,b.value,bill.valueAsNumber);}
    catch(e){status.textContent=e.message;return;}
    status.textContent=z.rows.length+' monthly bills · '+money(z.total)+' estimated total · '+
      (Math.abs(z.difference)<.005?'On budget':money(Math.abs(z.difference))+(z.difference>0?' over':' under')+' budget');
    result.innerHTML='<p>At the '+a.value+' average of ₹'+z.rows[0][1].toFixed(4)+' per dollar, the whole period would cost '+money(z.budget)+
      '. The highest monthly cost was '+money(z.highest.expense)+' in '+z.highest.month+'.</p>'+
      table(['Year','Bills','Estimated cost','Cost minus budget'],z.years.map(([y,n,v,d])=>[y,n,money(v),money(d)]))+
      '<details><summary>Monthly costs and rates</summary>'+table(['Month','INR per USD','Cost','Cost minus budget','Total so far'],
      z.rows.map(([m,r,,v,d,t])=>[m,r.toFixed(4),money(v),money(d),money(t)]))+'</details>';
    for(const t of result.querySelectorAll('.scroll'))t.tabIndex=0;
    save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-usd-expenses.csv');
  }
  a.onchange=b.onchange=bill.oninput=draw;draw();
}
