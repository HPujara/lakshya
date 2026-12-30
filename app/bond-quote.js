/* Plain fixed coupon, settlement on a coupon boundary, equal periods. */
(function(root){
  'use strict';
  function quote({face,price,coupon,periods,frequency,shift,fee}){
    if(![face,price,coupon,shift,fee].every(Number.isFinite)||face<1||face>1e9||price<.1||price>500||
       coupon<0||coupon>40||Math.abs(shift)>2000||fee<0||fee>1e7||
       ![1,2,4].includes(frequency)||!Number.isInteger(periods)||periods<1||periods>50*frequency)
      throw Error('Check amounts, payment frequency and term. Use 1–50 years or a shorter whole coupon period.');
    const cost=face*price/100,each=face*coupon/100/frequency;
    const flows=Array.from({length:periods},(_,i)=>each+(i===periods-1?face:0));
    function pv(rate){
      return flows.reduce((sum,c,i)=>sum+c/(1+rate/frequency)**(i+1),0);
    }
    function solve(amount){
      let low=-.999999*frequency,high=frequency;
      while(pv(high)>amount)high*=2;
      if(pv(low)<amount)throw Error('The fee or price is outside the yield solver range.');
      for(let k=0;k<100;k++){
        const mid=(low+high)/2;
        if(pv(mid)>amount)low=mid;else high=mid;
      }
      return (low+high)/2;
    }
    const yieldRate=solve(cost),after=solve(cost+fee),stress=yieldRate+shift/10000;
    if(stress<=-frequency)throw Error('Choose a smaller downward yield change.');
    const stressed=pv(stress);
    if(!Number.isFinite(stressed)||stressed>1e14)throw Error('The stressed value is outside the display range.');
    const rows=flows.map((v,i)=>[i+1,(i+1)/frequency,each,i===periods-1?face:0,v,v/(1+yieldRate/frequency)**(i+1)]);
    const duration=rows.reduce((sum,r)=>sum+r[1]*r[5],0)/cost;
    const modified=duration/(1+yieldRate/frequency);
    const csv=[['Plain fixed coupon','On coupon date','INR'],['Face',face,'Price per 100',price,'Annual coupon %',coupon],
      ['Frequency',frequency,'Periods',periods,'Fee',fee],['Yield %',100*yieldRate,'After fee %',100*after],
      ['Duration years',duration,'Modified duration',modified],['Shift bp',shift,'Cost',cost,'Stressed price',stressed],
      ['Period','Years','Coupon','Principal','Payment','Discounted value'],...rows];
    return {cost,each,yieldRate,after,stressed,duration,modified,rows,csv};
  }
  if(typeof module!=='undefined')module.exports=quote;else root.fixedCoupon=quote;
})(globalThis);

function initBondQuote(){
  const form=$('bondForm'),status=$('bondInfo'),out=$('bondResults'),save=$('bondSave');
  $('bondJump').onclick=()=>{$('bondLab').scrollIntoView();$('bondTitle').focus({preventScroll:true});};
  const money=v=>v.toLocaleString('en-IN',{style:'currency',currency:'INR'});
  const pct=r=>(100*r).toFixed(3)+'%';
  function draw(){
    out.replaceChildren();save.disabled=true;save.onclick=null;
    let z;
    try{
      const p=Object.fromEntries(Array.from(form.elements).filter(x=>x.name).map(x=>
        [x.name,x.tagName==='SELECT'?+x.value:x.valueAsNumber]));
      z=fixedCoupon(p);
    }catch(e){status.textContent=e.message;return;}
    status.textContent=pct(z.yieldRate)+' yield to maturity · '+pct(z.after)+' after purchase fee · '+money(z.each)+' each coupon';
    out.innerHTML=table(['Price before fee','Repriced bond','Change','Modified duration'],
      [[money(z.cost),money(z.stressed),pct(z.stressed/z.cost-1),z.modified.toFixed(2)+' years']])+
      '<details><summary>Payments and discounted values</summary>'+table(['Period','Years','Coupon','Principal','Paid','Present value'],
        z.rows.map(r=>[r[0],r[1],...r.slice(2).map(money)]))+'</details>';
    for(const el of out.querySelectorAll('.scroll'))el.tabIndex=0;
    save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-bond.csv');
  }
  form.oninput=draw;form.onsubmit=e=>{e.preventDefault();draw();};draw();
}
