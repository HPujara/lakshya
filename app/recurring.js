'use strict';
(function(root){
  function simulate(p){
    const {opened,months,deposit,rate,reserve,inflation,target}=p;
    if(typeof opened!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(opened)||opened<'1900-01-01'||opened>'2099-12-31'||
       !Number.isFinite(Date.parse(opened))||new Date(opened).toISOString().slice(0,10)!==opened)
      throw Error('Choose a valid opening date between 1900 and 2099.');
    if(!Number.isInteger(months)||months<3||months>120||months%3!==0)
      throw Error('Use a term of 3 to 120 months in whole quarters.');
    if(!Number.isInteger(deposit)||deposit<1||deposit>1e7)
      throw Error('Enter a monthly deposit of ₹1 to ₹1 crore in whole rupees.');
    if(![rate,reserve,inflation].every(v=>Number.isFinite(v)&&v>=0)||rate>25||reserve>100||inflation>25)
      throw Error('Use 0–25% for interest and inflation, and 0–100% for the interest reserve.');
    if(target!=null&&(!Number.isInteger(target)||target<1||target>1e10))
      throw Error('Leave the target blank or enter a positive whole rupee amount up to ₹1,000 crore.');
    const [y,m,d]=opened.split('-').map(Number);
    function date(i){
      const last=new Date(Date.UTC(y,m+i,0)).getUTCDate();
      return new Date(Date.UTC(y,m+i-1,Math.min(d,last))).toISOString().slice(0,10);
    }
    const q=rate/400,monthly=Math.cbrt(1+q);
    const instalmentFactor=q+(monthly*monthly-1)+(monthly-1);
    function run(amount,rows){
      let net=0,gross=0,held=0;
      for(let i=0;i<months;i+=3){
        const interest=Math.round(net*q+amount*100*instalmentFactor+1e-7);
        const hold=Math.round(interest*reserve/100);
        gross+=amount*300+Math.round(gross*q+amount*100*instalmentFactor+1e-7);
        net+=amount*300+interest-hold;
        held+=hold;
        if(rows)rows.push([date(i),date(i+1),date(i+2),date(i+3),amount*3,interest/100,hold/100,net/100,gross/100]);
      }
      return {net:net/100,gross:gross/100,held:held/100};
    }
    const rows=[],{net,gross,held}=run(deposit,rows);
    let minimum=null;
    if(target!=null&&run(1e7).net>=target){
      let lo=1,hi=1e7;
      while(lo<hi){
        const mid=Math.floor((lo+hi)/2);
        if(run(mid).net>=target)hi=mid;else lo=mid+1;
      }
      minimum=lo;
    }
    const paid=months*deposit,real=net/(1+inflation/100)**(months/12),maturity=date(months);
    const csv=[['Recurring deposits','Monthly deposits in advance','Equal periods','Quarterly interest in arrears'],
      ['Opening',opened,'Months',months,'Monthly INR',deposit,'Annual nominal %',rate],
      ['Reserve % of interest',reserve,'Annual inflation %',inflation,'Maturity',maturity],
      ['Deposits INR',paid,'Unreserved INR',gross,'Reserved INR',held,'Maturity after reserve INR',net,'Opening value INR',real],
      ['Target INR',target??'None','Minimum monthly INR',minimum??(target==null?'Not requested':'Above limit')],
      ['First due','Second due','Third due','Credit date','Quarter deposits INR','Interest before reserve INR',
        'Set aside INR','Balance INR','Balance without reserve INR'],...rows];
    return {maturity,paid,net,gross,held,minimum,real,rows,csv};
  }
  if(typeof module!=='undefined')module.exports=simulate;else root.recurringDeposits=simulate;
})(globalThis);

function showRecurring(){
  const section=$('rdPlan'),jump=$('rdJump');
  section.hidden=jump.hidden=view!=='deposit';
  if(section.hidden||jump.onclick)return;
  jump.onclick=()=>{section.scrollIntoView();$('rdTitle').focus({preventScroll:true});};
  const save=$('rdSave'),status=$('rdStatus'),out=$('rdDetails'),form=$('rdInputs');
  const money=v=>v.toLocaleString('en-IN',{style:'currency',currency:'INR'});
  function draw(){
    save.disabled=true;save.onclick=null;out.replaceChildren();
    const p={};
    for(const el of form.elements){
      if(!el.name)continue;
      p[el.name]=el.type==='date'?el.value:el.name==='target'&&el.value===''&&!el.validity.badInput?null:el.valueAsNumber;
    }
    let z;
    try{z=recurringDeposits(p);}
    catch(e){status.textContent=e.message;return;}
    status.textContent=money(z.net)+' at maturity on '+z.maturity+' · '+money(z.paid)+' deposited · '+money(z.net-z.paid)+' retained interest';
    const target=p.target==null?'':'<p class="rdTarget">'+(z.minimum===null?'Target exceeds this calculator’s deposit limit.':
      'To reach '+money(p.target)+' after the reserve, deposit at least '+money(z.minimum)+' each month. '+
      (z.net>=p.target?'Current surplus ':'Current shortfall ')+money(Math.abs(z.net-p.target))+'.')+'</p>';
    out.innerHTML=target+table(['Without reserve','Interest set aside','After reserve','In opening rupees'],
      [[z.gross,z.held,z.net,z.real].map(money)])+
      '<details><summary>Deposit dates and quarterly balances</summary>'+
      table(['First payment','Second','Third','Credit date','Deposits','Interest','Set aside','Balance','Without reserve'],
        z.rows.map(row=>[...row.slice(0,4),...row.slice(4).map(money)]))+'</details>';
    for(const t of out.querySelectorAll('.scroll'))t.tabIndex=0;
    save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-recurring-deposit.csv');
  }
  form.oninput=draw;form.onsubmit=e=>{e.preventDefault();draw();};
  $('rdReset').onclick=()=>{form.reset();draw();};draw();
}
