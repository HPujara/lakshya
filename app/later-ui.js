'use strict';
function initLaterMarkets(){
  const panel=data.holdout.panel,scores=data.holdout.scores;
  const select=$('laterSymbol'),names=Object.keys(panel);
  for(const name of names)select.add(new Option(name,name));
  $('laterJump').onclick=()=>{$('laterStudy').scrollIntoView();$('laterTitle').focus({preventScroll:true});};
  const f=n=>n.toFixed(2);
  function draw(){
    const k=select.value,rows=panel[k],fund=data.references.funds[k];
    $('laterModels').innerHTML=table(['Method','All funds · MAE','Bias','MAE vs zero','90% block interval',k+' · MAE'],
      scores.map(s=>[s.name,f(s.mae),f(s.bias),f(s.delta),s.band.map(f).join(' to '),f(s.per[k])]));
    const best=scores.reduce((a,b)=>a.mae<=b.mae?a:b);
    $('laterStatus').textContent=best.name+' had the smallest pooled error at '+f(best.mae)+' bp. '+k+' closed above NAV in '+
      rows.filter(r=>r.bp>0).length+' of '+rows.length+' months.';
    const labels=['Close date','Price (₹)','NAV (₹)','Actual bp',...scores.map(s=>s.name+' bp')];
    const values=rows.map(r=>[r.day,r.price,r.nav,r.bp,...scores.map(s=>r.pred[s.name])]);
    $('laterMonths').innerHTML=table(labels,values.map(r=>[...r.slice(0,3),...r.slice(3).map(f)]));
    for(const t of $('laterStudy').querySelectorAll('.scroll'))t.tabIndex=0;
    $('laterSave').onclick=()=>saveCSV([['ETF',k,'ISIN',fund.isin,'Scheme',fund.code],
      ['Price SHA-256',fund.priceHash],['NAV SHA-256',fund.sha256],
      ['Method','Pooled MAE bp','Bias','Delta vs zero','P05','P95','Fund MAE'],
      ...scores.map(s=>[s.name,s.mae,s.bias,s.delta,...s.band,s.per[k]]),labels,...values],'lakshya-premium-'+k+'.csv');
  }
  select.onchange=draw;draw();
}

function initNavPlan(){
  const source=data.pensions.equity,rows=source.series;
  const select=$('navPlanFund'),out=$('navPlanData'),status=$('navPlanStatus'),save=$('navPlanSave');
  source.names.forEach((n,i)=>select.add(new Option(n,i)));
  function draw(){
    out.replaceChildren();save.disabled=true;save.onclick=null;
    const index=+select.value,amount=$('navPlanAmount').valueAsNumber;
    if(!Number.isInteger(amount)||amount<1||amount>10000000){
      status.textContent='Enter a whole monthly amount between ₹1 and ₹1 crore.';return;
    }
    const fee=$('navPlanFee').valueAsNumber;
    if(!Number.isFinite(fee)||fee<0||fee>=amount){
      status.textContent='Use a nonnegative fee smaller than the monthly contribution.';return;
    }
    const results=source.names.map((name,i)=>{
      let units=0;
      const ledger=rows.map((r,j)=>{
        const paid=j===rows.length-1?0:amount;
        units+=(paid?paid-fee:0)/r.nav[i];
        return [name,r.date,r.nav[i],paid,units,units*r.nav[i],r.source];
      });
      return {name,ledger,end:ledger.at(-1)[5]};
    });
    const paid=amount*(rows.length-1),chosen=results[index];
    status.textContent=chosen.name+' · '+rs(paid)+' deposited · '+rs(fee*(rows.length-1))+' fees · '+rs(chosen.end)+' on '+rows.at(-1).date;
    out.innerHTML=table(['Pension manager','Final value','Gain or loss'],results.map(v=>[v.name,rs(v.end),rs(v.end-paid)]))+
      '<details><summary>Unit ledger and monthly source reports</summary>'+table(['NAV date','NAV','Added','Units held','Value'],
        chosen.ledger.map(r=>['<a target="_blank" rel="noopener noreferrer" href="'+r[6]+'">'+r[1]+' ↗</a>',r[2],rs(r[3]),r[4].toFixed(5),rs(r[5])]))+'</details>';
    for(const t of out.querySelectorAll('.scroll'))t.tabIndex=0;
    save.disabled=false;save.onclick=()=>saveCSV([['NPS Trust','Scheme E Tier I','NAV SHA-256',source.hash],
      ['Fee per deposit INR',fee],['Manager','NAV date','Unit NAV','Contribution INR','Total units','Balance INR','Source'],
      ...results.flatMap(r=>r.ledger)],'lakshya-nps-units.csv');
  }
  select.onchange=$('navPlanFee').oninput=$('navPlanAmount').oninput=draw;draw();
}
