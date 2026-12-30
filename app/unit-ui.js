'use strict';
function unitChart(results,labels){
  const [a,b]=results,top=Math.max(...results.flatMap(x=>x.rows.map(r=>Math.max(r[7],x.paid))));
  const x=i=>12+576*i/(a.rows.length-1),y=v=>152-137*v/top;
  const line=(values,color,dash='')=>'<polyline vector-effect="non-scaling-stroke" points="'+values.map((v,i)=>x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ')+
    '" fill="none" stroke="'+color+'" stroke-width="2" stroke-dasharray="'+dash+'"/>';
  const paid=a.rows.map((r,i)=>Math.min(i+1,a.rows.length-1)*a.rows[0][3]);
  return '<figure class="unitChart"><figcaption>Account value · <b>'+labels[0]+'</b> / <b>'+labels[1]+'</b> · Deposits dashed</figcaption>'+
    '<svg viewBox="0 0 600 165" role="img" aria-label="Value from zero to '+rs(top)+'. Exact monthly values in the unit ledger.">'+
    '<path d="M12 15H588M12 83H588M12 152H588" stroke="var(--line)" fill="none"/>'+
    line(paid,'var(--sub)','4 5')+line(a.rows.map(r=>r[7]),'var(--accent)')+line(b.rows.map(r=>r[7]),'var(--gold)')+
    '</svg><div class="between"><span>'+a.rows[0][1].slice(0,7)+'</span><span>₹0 – '+rs(top)+'</span><span>'+a.rows.at(-1)[1].slice(0,7)+'</span></div></figure>';
}
function showUnitLab(){
  const panel=$('unitLab'),rates=$('rateReplay');
  panel.hidden=view!=='products';
  rates.hidden=!['epf','deposit'].includes(view);
  const jump=$('unitJump');
  jump.hidden=panel.hidden&&rates.hidden;
  jump.textContent=panel.hidden?'Historical rates ↓':'Compare fund histories ↓';
  jump.onclick=()=>{
    const block=panel.hidden?rates:panel,title=block.querySelector('h2');
    block.scrollIntoView();title.tabIndex=-1;title.focus({preventScroll:true});
  };
  if(!rates.hidden&&rates.dataset.mode!==view)initRateReplay(rates,view);
  if(panel.hidden||panel.dataset.ready)return;
  panel.dataset.ready='yes';
  const {items,report,version}=data.units;
  const checks=globalThis.GOAL_VALIDATION.risk.transfer;
  const hits=checks.reduce((n,v)=>n+v.hits,0),n=checks.reduce((s,v)=>s+v.n,0);
  const groups={MF:'Mutual funds · direct growth',ETF:'ETFs · NAV only',E:'NPS I · equity',C:'NPS I · corporate debt',G:'NPS I · government securities'};
  const name=x=>x.name+(x.kind.length===1?' / '+x.kind:'')+(x.closed?' (ceased)':'');
  const find=k=>items.find(i=>i.code===k);
  for(const id of ['unitA','unitB']){
    const select=$(id);
    for(const [key,label] of Object.entries(groups)){
      const group=document.createElement('optgroup');group.label=label;
      for(const i of items.filter(x=>x.kind===key))group.append(new Option(name(i),i.code));
      select.append(group);
    }
    select.value=id==='unitA'?'120716':'120503';
    select.onchange=()=>refresh(true);
  }
  const code=id=>$(id).value;
  const download=$('unitSave'),out=$('unitOutput'),status=$('unitStatus');
  $('unitAudit').innerHTML='<p>Ten August 2025 Scheme E annual returns match 29 August 2024. Quarter comparisons match different May dates within the precision of the disclosures. The replay always uses the last observed monthly value.</p>'+
    table(['Manager','Matching May 2025 date'],report.august.map(([label,day])=>[label,day+' May']))+
    '<p>All 102 previously recorded Scheme E values matched. Of 180 annual comparisons, '+report.gaps.length+' differ by over 0.011 percentage points. We keep both sources separate.</p>'+
    '<details><summary>Inspect differences</summary>'+table(['Manager','Scheme','April start','Report %','NAV ratio %'],
      report.gaps.map(([m,k,y,r,v])=>[m,k,y,r,v.toFixed(4)]))+'</details>'+
    '<h3>How often did the downside model cover the loss?</h3><p>'+hits+' of '+n+' overlapping annual windows ('+pct(hits/n)+') stayed inside the estimated 90th percentile. Each fit used only earlier Nifty history. These funds share market exposures and the checks overlap.</p>'+
    table(['Series','Covered','Checked','Coverage'],checks.map(x=>[name(find(x.code)),x.hits,x.n,pct(x.hits/x.n)]))+
    '<p>Max Life ceased in April 2025. Its final partial month is excluded and the successor fund is separate. The sample does not cover every closed or merged scheme. ETF series start after the last major NAV break. No split or dividend adjustment is assumed.</p>'+
    '<p>Sources · <a href="https://github.com/rishikeshsreehari/npsnav" target="_blank" rel="noopener noreferrer">NPS archive ↗</a> · <a href="https://github.com/paganwinter/mf-data" target="_blank" rel="noopener noreferrer">Fund NAV archive ↗</a> · <a href="https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/Scheme_E_Tier1.pdf" target="_blank" rel="noopener noreferrer">August disclosure ↗</a></p>';
  $('unitAudit').innerHTML+='<details><summary>Coverage and exclusions by scheme</summary>'+
    table(['Code','Series','From','Through','Monthly values','Excluded'],items.map(item=>{
      const rows=UnitLab.usable(item);
      return [item.code,name(item),rows[0][0],rows.at(-1)[0],rows.length,item.points.length-rows.length];
    }))+'</details>';
  $('unitModelSave').onclick=()=>saveCSV([['Code','Origin','End','Downside estimate %','Observed drawdown %'],
    ...checks.flatMap(x=>x.rows.map(row=>[x.code,...row]))],'lakshya-downside.csv');
  function refresh(reset=false){
    download.disabled=true;download.onclick=null;out.replaceChildren();
    const selected=[find(code('unitA')),find(code('unitB'))];
    const windows=selected.map(UnitLab.usable);
    const first=windows.map(p=>p[0][0].slice(0,7)).sort().at(-1);
    const last=windows.map(p=>p.at(-1)[0].slice(0,7)).sort()[0];
    if(reset){
      for(const id of ['unitStart','unitEnd']){
        const select=$(id);select.replaceChildren();
        for(const [day] of windows[0]){
          const month=day.slice(0,7);
          if(month>=first&&month<=last)select.add(new Option(month,month));
        }
        select.value=id==='unitStart'?first:last;
      }
    }
    try{
      if(selected[0]===selected[1])throw Error('Choose two different series.');
      if(first>last)throw Error('These series have no shared months.');
      const a=code('unitStart'),b=code('unitEnd');
      const results=selected.map(x=>UnitLab.replay(x,a,b,$('unitPay').valueAsNumber,$('unitFee').valueAsNumber));
      const rho=UnitLab.pair(results[0].changes,results[1].changes);
      const mismatches=results[0].rows.filter((v,i)=>v[1]!==results[1].rows[i][1]).length;
      status.textContent=rs(results[0].paid)+' deposited in each · '+(results[0].rows.length-1)+' payments · Monthly correlation '+(rho===null?'undefined':rho.toFixed(2))+' · '+mismatches+' different valuation dates';
      const value=()=>results.map((r,j)=>'<article><small>'+name(selected[j])+'</small><strong>'+rs(r.value)+'</strong><span>'+
        (r.cash===null?(selected[j].kind==='ETF'?'NAV only · no market sale':'Account value · exit rules apply'):rs(r.cash)+' accessible before tax')+'</span></article>').join('');
      out.innerHTML='<div class="unitCards">'+value()+'</div>'+unitChart(results,selected.map(name))+
        table(['Measure',...selected.map(name)],[
          ['Annualised NAV return',...results.map(x=>pct(x.annual))],['Annualised volatility',...results.map(x=>pct(x.vol))],
          ['Worst month',...results.map(x=>pct(x.worst))],['Maximum drawdown',...results.map(x=>pct(x.dd))],
          ['Longest time below peak',...results.map(x=>x.longest+' mo')],
          ['Locked value',...results.map(x=>x.cash===null?'—':rs(x.locked))],
          ['Exit load',...results.map(x=>x.cash===null?'—':rs(x.cost))]])+
        '<p>Returns describe unit values before deposits. Dates can differ within a month. The final observation values the holdings without a new payment. A fee reduces every purchase.</p>'+
        '<p>Illustrative terms applied to every purchase. Axis ELSS units unlock after three years per lot. For Parag Parikh Flexi Cap the first 10% of each lot is free, then 2% through day 365 and 1% through day 730. UTI Nifty 50 assumes no exit load. No earlier sales, taxes, settlement delay or transaction restrictions are modelled beyond these terms.</p>'+
        '<details><summary>Inspect dated units</summary>'+results.map((r,i)=>'<h3>'+name(selected[i])+'</h3>'+
          table(['Date','NAV','Deposit','Units held','Balance'],r.rows.map(row=>[row[1],row[2],rs(row[3]),row[6].toFixed(4),rs(row[7])]))).join('')+'</details>';
      download.disabled=false;
      download.onclick=()=>saveCSV([['Archive SHA-256',version],['Code','Series','Type','Deposited','Value','Accessible before tax','Drawdown %','Volatility %'],
        ...selected.map((x,j)=>[x.code,name(x),groups[x.kind],results[j].paid,results[j].value,results[j].cash??'Not modelled',results[j].dd*100,results[j].vol*100]),
        ['Code','NAV date','NAV','Deposit INR','Fee INR','Units bought','Units held','Value INR','Lot locked at end INR','Lot exit load INR'],
        ...results.flatMap(r=>r.rows)],'lakshya-unit-comparison.csv');
    }catch(e){
      if(e instanceof TypeError||e instanceof ReferenceError)throw e;
      status.textContent=e.message;
    }
    for(const el of panel.querySelectorAll('.scroll'))el.tabIndex=0;
  }
  for(const k of ['unitStart','unitEnd','unitPay','unitFee'])$(k).oninput=()=>refresh();
  refresh(true);
}

function initRateReplay(panel,mode){
  panel.dataset.mode=mode;
  const epf=mode==='epf';
  const choices=Array.from({length:epf?9:10},(_,i)=>'<option>'+(2016+i)+'</option>').join('');
  const field=(id,label,amount)=>'<label>'+label+'<input type="number" class="entry" min="0" id="'+id+'" value="'+amount+'"></label>';
  panel.innerHTML='<div class="between"><div class="eyebrow">Historical rates / '+(epf?'EPF':'National Savings')+'</div><button class="export" id="rateExport">Export years ↓</button></div>'+
    '<h2>'+(epf?'How much did a break in contributions cost?':'What if I renewed every April?')+'</h2>'+
    '<p>'+(epf?'Use monthly EPF credits after pension deductions. The pause affects the first year only. Interest uses the balance before each monthly deposit.':
      'A separate one-year National Savings Time Deposit example. Each April uses the published opening rate, with quarterly compounding. Reinvest whole hundreds and keep the remainder as cash.')+'</p>'+
    '<div class="extraInputs"><label>Start in April<select id="rateFrom">'+choices+'</select></label><label>Last April<select id="rateTo">'+choices+'</select></label>'+
    field('rateOpen','Opening balance (₹)',100000)+(epf?field('rateCredit','Monthly EPF credit (₹)',2350)+field('rateExtra','Extra monthly credit (₹)',0)+
      field('rateSkip','First months paused',3):'')+'</div><p id="rateStatus" role="status"></p><div id="rateResult"></div>'+
    '<p>Historical illustration before tax. Annual interest rounded to whole rupees. '+(epf?'Assumes continued interest eligibility, constant credits and no withdrawals. <a href="https://pdunass.epfo.gov.in/wp-content/uploads/pdunass-documents/research/journal/indian-journal-of-social-security-vol-1-2026.pdf#page=120" target="_blank" rel="noopener noreferrer">EPFO history ↗</a>':
    'Uses one reinvestment convention throughout. <a href="https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=185" target="_blank" rel="noopener noreferrer">National Savings Institute rates ↗</a>')+'</p>';
  $('rateTo').value=epf?'2024':'2025';
  function draw(){
    const btn=$('rateExport'),output=$('rateResult'),status=$('rateStatus');
    output.replaceChildren();btn.disabled=true;btn.onclick=null;
    try{
      const args=[mode,+$('rateFrom').value,+$('rateTo').value,$('rateOpen').valueAsNumber];
      if(epf)args.push($('rateCredit').valueAsNumber,$('rateExtra').valueAsNumber);
      const r=UnitLab.history(...args,...(epf?[$('rateSkip').valueAsNumber]:[]));
      const headers=['April start','Rate %','Opening','Added','Interest','End balance','Cash held'];
      status.textContent=rs(r.value+r.idle)+' at the end of March '+(Number($('rateTo').value)+1)+(epf?
        ' · '+rs(UnitLab.history(...args).value-r.value)+' less than uninterrupted credits':' · Includes '+rs(r.idle)+' in cash');
      output.innerHTML=table(headers,r.rows.map(([y,rate,...v])=>[y,rate.toFixed(2),...v.map(rs)]));
      output.querySelector('.scroll').tabIndex=0;
      btn.disabled=false;btn.onclick=()=>saveCSV([headers,...r.rows],'lakshya-'+mode+'-rates.csv');
    }catch(e){status.textContent=e.message;}
  }
  panel.oninput=draw;draw();
}
