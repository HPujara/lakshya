'use strict';
function initTaxYear(){
  const group=$('yearHoldings'),losses=$('yearLosses'),status=$('yearStatus'),view=$('yearDetails'),save=$('yearExport');
  const money=v=>v.toLocaleString('en-IN',{style:'currency',currency:'INR'});
  const choices=[['equity','Equity fund'],['debt','Specified debt fund'],['gold','Listed gold ETF']];
  function add(parent,kind,st,lt){
    const loss=parent===losses,el=document.createElement('div');
    el.className='saleEntry';
    const opts=loss?Array.from({length:8},(_,i)=>[2018+i,(2018+i)+'–'+(19+i)]):choices;
    const field=(name,v)=>'<label>'+name+' (₹)<input type="number" step="any" class="entry" value="'+v+'"></label>';
    el.innerHTML='<label>'+(loss?'Loss FY':'Holding')+'<select class="entry">'+opts.map(([k,name])=>'<option value="'+k+'">'+name+'</option>').join('')+'</select></label>'+
      field(loss?'Short loss':'Short gain / loss',st)+field(loss?'Long loss':'Long gain / loss',lt)+'<button type="button" class="text">Remove</button>';
    el.querySelector('select').value=kind;
    el.querySelector('button').onclick=()=>{el.remove();draw();};
    parent.append(el);
    return el;
  }
  const read=parent=>Array.from(parent.children,el=>{
    const [a,b]=el.querySelectorAll('input'),key=el.querySelector('select').value;
    return {...(parent===group?{kind:key}:{year:Number(key)}),st:a.valueAsNumber,lt:b.valueAsNumber};
  });
  let snapshot;
  function draw(){
    delete $('yearSheet').dataset.change;
    view.replaceChildren();save.disabled=true;save.onclick=null;
    $('yearAdd').disabled=group.childElementCount>=36;
    $('yearCopy').disabled=!snapshot||$('yearAdd').disabled;
    $('yearPrior').disabled=losses.childElementCount>=8;
    const amount=$('yearIncome').valueAsNumber;
    let z;
    try{z=YearTax.annual(amount,read(group),read(losses));}
    catch(e){status.textContent=e.message;return;}
    const f=z.final;
    $('yearSheet').dataset.change=String(Math.round(z.change*100)/100);
    status.textContent=money(f.tax)+' estimated tax · '+money(z.change)+' change from income alone · '+money(z.netGain-z.change)+' net gain after the change';
    view.innerHTML=table(['Component','Income alone','With sales'],[
      ['Slab tax',money(z.base.normal.tax),money(f.normal.tax)],['Special rates',money(0),money(f.special)],
      ['Rebate',money(z.base.rebate),money(f.rebate)],['Cess',money(z.base.cess),money(f.cess)],['Total',money(z.base.tax),money(f.tax)]])+
      '<p>Equity long-term exclusion used '+money(f.excluded)+' · Unused losses expiring '+money(z.expires)+' · Potential carry-forward '+money(z.carry)+'</p>'+
      '<details><summary>Slabs and loss balances</summary>'+
      table(['Rate','Amount in band','Tax'],f.normal.bands.map(r=>[r.rate+'%',money(r.base),money(r.tax)]))+
      table(['Loss year starting','Short loss used','Long loss used','Unused short','Unused long','Last FY starting'],z.ledger.map(r=>[r.year,money(r.st-r.leftST),money(r.lt-r.leftLT),money(r.leftST),money(r.leftLT),r.year+8]))+'</details>';
    for(const t of view.querySelectorAll('.scroll'))t.tabIndex=0;
    save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-tax-year.csv');
  }
  function clear(){
    group.replaceChildren();losses.replaceChildren();draw();
  }
  $('yearReset').onclick=clear;
  $('yearAdd').onclick=()=>{add(group,'equity',0,0).querySelector('select').focus();draw();};
  $('yearPrior').onclick=()=>{
    const used=read(losses).map(r=>r.year);
    add(losses,Array.from({length:8},(_,i)=>2025-i).find(v=>!used.includes(v)),0,0);draw();
  };
  $('yearCopy').onclick=()=>{if(snapshot){
    const r=add(group,snapshot.kind,snapshot.st,snapshot.lt);
    snapshot=null;draw();r.querySelector('select').focus();
  }};
  $('yearJump').onclick=()=>{$('yearSheet').scrollIntoView();$('yearHeading').focus({preventScroll:true});};
  $('yearSheet').oninput=draw;
  add(group,'equity',60000,160000);add(group,'gold',-15000,10000);draw();
  return (kind,z)=>{
    snapshot=z?{kind,st:z.totals.short,lt:z.totals.long}:null;
    $('yearCopy').disabled=!snapshot||group.childElementCount>=36;
  };
}
