'use strict';
function initSalesLedger(){
  const yearSnapshot=initTaxYear();
  const section=$('salesLedger'),status=$('salesStatus'),output=$('salesResults'),save=$('salesExport');
  const lists={},money=x=>x.toLocaleString('en-IN',{style:'currency',currency:'INR'});
  function add(list,sold='',units='',price=''){
    const row=document.createElement('div');row.className='saleEntry';
    row.innerHTML='<label>Sale date<input class="entry" type="date" min="2026-04-01" max="2027-03-31" required></label>'+
      '<label>Units sold<input class="entry" type="number" min="0" step="any" required></label>'+
      '<label>Unit price (₹)<input class="entry" type="number" min="0.0001" step="any" required></label>'+
      '<button class="text">Remove</button>';
    row.querySelectorAll('input').forEach((el,i)=>el.value=[sold,units,price][i]);
    row.querySelector('button').onclick=()=>{row.remove();draw();};
    list.append(row);
    return row;
  }
  function example(list){
    list.replaceChildren();
    add(list,'2026-07-01',1000,150);
    add(list,'2026-11-02',1500,165);
    add(list,'2027-02-01',1000,110);
  }
  function draw(){
    const kind=$('saleFund').value;
    if(!lists[kind]){
      const list=document.createElement('div');
      example(list);lists[kind]=list;
    }
    const list=lists[kind];
    if(list.parentElement!==$('salesEntries'))$('salesEntries').replaceChildren(list);
    $('salesKind').textContent=$('saleFund').selectedOptions[0].text;
    $('salesAdd').disabled=list.childElementCount===36;
    for(const [i,el] of [...list.querySelectorAll('button')].entries()){
      el.disabled=list.childElementCount===1;el.setAttribute('aria-label','Remove sale '+(i+1));
    }
    yearSnapshot(kind,null);
    save.disabled=true;save.onclick=null;output.replaceChildren();
    try{
      const used=kind==='equity'?$('used').valueAsNumber:0;
      const sales=Array.from(list.children,row=>{
        const [d,n,p]=row.querySelectorAll('input');
        return {sold:d.value,units:n.valueAsNumber,price:p.valueAsNumber};
      });
      const z=LakshyaCosts.ledger(purchaseInputs(),sales,kind,used,$('saleRate').valueAsNumber);
      yearSnapshot(kind,z);
      status.textContent=money(z.proceeds)+' sold · '+money(z.totals.tax)+' estimated tax · '+money(z.net)+' after reserve';
      output.innerHTML=table(['Sale','Gross','Short gain','Long gain','Tax to date','Reserve change','Cash after reserve'],
        z.rows.map(r=>[r.sold,money(r.gross),money(r.st),money(r.lt),money(r.tax),money(r.reserve),money(r.net)]))+
        '<p>'+z.remaining.toLocaleString('en-IN',{maximumFractionDigits:6})+' units left after all purchases and sales. Unused short loss '+money(z.shortLoss)+' · Unused long loss '+money(z.longLoss)+' · Threshold applied '+money(z.totals.relief)+'.</p>'+
        '<details><summary>Trace sales to purchases</summary>'+table(['Sale','Lot','Bought','Sold','Term','Units','Cost','Gain'],
          z.matches.map(r=>[r.sale,r.lot,r.bought,r.sold,r.term,r.taken.toFixed(6),money(r.cost),money(r.gain)]))+'</details>';
      output.querySelectorAll('.scroll').forEach(el=>el.tabIndex=0);
      save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-sales-'+kind+'-2026-27.csv');
    }catch(e){
      status.textContent=e.message;
      if(e instanceof TypeError||e instanceof ReferenceError)throw e;
    }
  }
  $('salesAdd').onclick=()=>{
    const row=add(lists[$('saleFund').value]);draw();row.querySelector('input').focus();
  };
  $('salesReset').onclick=()=>{example(lists[$('saleFund').value]);draw();};
  $('salesJump').onclick=()=>{section.scrollIntoView();$('salesHeading').focus({preventScroll:true});};
  $('salesEntries').oninput=draw;
  return draw;
}
function purchaseInputs(){
  return Array.from($('lots').children,row=>{
    const [d,c,n]=row.querySelectorAll('input');
    return {bought:d.value,amount:c.valueAsNumber,nav:n.valueAsNumber};
  });
}
