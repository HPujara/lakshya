'use strict';
function feature(start){
  const items=[];
  let wealth=0,paid=0,early=0;
  for(let age=26;age<=60;age++){
    for(let m=0;m<12;m++){
      early=early*1.08**(1/12)+10000;
      if(age>start){wealth=wealth*1.08**(1/12)+10000;paid+=10000;}
    }
    items.push({age,wealth,paid,early});
  }
  const selected=document.querySelectorAll('[data-start]');
  selected.forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.start)===start));
  $('heroAmount').textContent=short(wealth);$('heroAmount').title=rs(wealth);
  $('heroPaid').textContent=short(paid);$('heroGain').textContent=short(wealth-paid);
  const top=195;
  // Keep all three scenarios on the same scale, with a grid line every ₹50 lakh.
  const scale=40/5000000;
  let lines='';
  for(let i=0;i<=4;i++){
    const y=top-40*i;
    if(i===2||i===4)lines+='<text x="2" y="'+(y-6)+'">₹'+i/2+' Cr</text>';
    lines+='<path d="M2 '+y+'H526" stroke="var(--line)" stroke-dasharray="3 4"/>';
  }
  const bars=items.map((a,i)=>{
    const left=i*15+3,base=top-a.paid*scale;
    const hover='<title>Age '+a.age+' · '+rs(a.wealth)+'</title>';
    return '<g>'+hover+'<rect x="'+left+'" y="'+base+'" width="11" height="'+(a.paid*scale)+'" fill="var(--ink)"/>'+
     '<rect x="'+left+'" y="'+(top-a.wealth*scale)+'" width="11" height="'+Math.max(0,(a.wealth-a.paid)*scale)+'" fill="var(--accent)"/>'+
     '</g>';
  }).join('');
  let ticks='';
  for(let i=0;i<=7;i++){
    ticks+='<text x="'+(i===0?1:i*75-6)+'" y="220" text-anchor="'+(i===0?'start':i===7?'end':'middle')+'">'+(25+5*i)+'</text>';
  }
  if(start!==25){
    const points=items.map((a,i)=>(i*15+8.5)+','+(top-a.early*scale)).join(' ');
    lines+='<polyline points="'+points+'" fill="none" stroke="var(--sub)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="510" y="22" text-anchor="end">Start at 25</text>';
  }
  $('heroPlot').innerHTML=lines+bars+ticks;
  $('heroPlot').setAttribute('aria-label','At 60, saving from age '+start+' gives '+rs(wealth)+', including deposits of '+rs(paid)+'.');
  $('heroDelta').textContent=start===25?'Try 35 or 45 to compare a later start.':short(early-wealth)+' less at 60 than starting at 25.';
  $('heroCaption').textContent='₹10,000 monthly from age '+start+', assuming 8% annual growth. Deposits arrive at month end. Before fees, tax and inflation.';
}
function inkChart(kind){
  const line=(d,stroke='var(--accent)',width=2.8)=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" vector-effect="non-scaling-stroke"/>';
  let svg='';
  const path=values=>values.map((v,i)=>(i?'L':'M')+(i*340/(values.length-1))+' '+(99-v*90)).join(' ');
  for(let i=0;i<4;i++)svg+=line('M0 '+(9+i*30)+'H340','var(--line)',1);
  const steps=Array.from({length:31},(_,i)=>i/30);
  if(kind==='plan'||kind==='age'||kind==='scenarios'||kind==='review'){
    const vals=steps.map(t=>.02+.9*t**2.4);
    const median=path(vals);
    svg+='<path d="'+median+'L340 100H0Z" fill="var(--soft)"/>'+line(median);
    svg+=line(path(steps.map(t=>kind==='plan'?.35+t*.36:t*.32)),'var(--ink)',1.7);
  }else if(kind==='markets'&&data?.gold?.months){
    const history=Markets.compare(data,Markets.defaults);
    const top=Math.max(...history.series.flatMap(s=>s.value));
    for(const [i,color] of [[1,'var(--ink)'],[2,'var(--gold)'],[0,'var(--accent)']])svg+=line(path(history.series[i].value.map(v=>v/top)),color,i?1:2.3);
  }else if(kind==='stress'){
    svg+=line(path([.14,.19,.23,.27,.21,.35,.32,.45,.55,.49,.58,.61,.77,.84,.16,.22,.31,.29,.43,.51,.55,.7]));
  }else if(kind==='family'||kind==='compare'){
    for(let j=0;j<14;j++){
      const x=j*25;
      const a=kind==='family'?84-j*4:13+j*3,b=kind==='family'?87-a:9+.46*j*j;
      svg+='<rect x="'+x+'" y="'+(99-a)+'" width="10" height="'+a+'" fill="var(--ink)"/><rect x="'+(x+11)+'" y="'+(99-b)+'" width="10" height="'+b+'" fill="var(--accent)"/>';
    }
  }else if(['retire','epf','deposit'].includes(kind)){
    const y=kind==='retire'?steps.map(t=>.93-.86*t**2):steps.map(t=>.12+.75*t**1.65);
    svg+=line(path(y))+line(path(steps.map(t=>kind==='retire'?.92-.9*t:.12+.45*t)),'var(--ink)',1.8);
  }else if(kind==='products'||kind==='child'){
    const adult=kind==='products';
    const profile=steps.map(t=>.08+.85*t**1.7);
    svg+=line(path(profile),'var(--ink)',2);
    svg+=line(path(profile.map((x,i)=>adult ? x*(i>13 ? .8 : .2) : i===30 ? x*.8 : i>6 ? .28*i/30 : 0)));
  }else if(kind==='costs'){
    svg+=line(path(LakshyaCosts.cpi.map(d=>d.pct/8)));
  }else{
    for(let i=0;i<6;i++)svg+=line('M'+(i*13+5)+' '+(i*16+9)+'h230','var(--soft)',9)+'<circle fill="var(--accent)" cx="'+(90+((i*47)%143))+'" cy="'+(i*16+9)+'" r="4"/>';
  }
  return '<svg aria-hidden="true" viewBox="0 0 340 106">'+svg+'</svg>';
}
function buildStories(){
  const stories=[
    ['plan','Goal planning','Can you reach your target?','Compare a future cost with 4,000 possible savings paths.'],
    ['age','Wealth by age','How much could you have at 60?','Combine investments and see what your balance could buy.'],
    ['review','Savings dashboard','What changes with another mix?','Follow two monthly budgets through time and download a comparison.'],
    ['stress','Stress tests','What if 2008 happened again?','Replay three market years, explore starting dates or test a pause in income.'],
    ['compare','Portfolio comparison','What changes with the mix?','Compare equity, fixed growth and a gilt fund on the same market history.'],
    ['family','Family budget','Two goals, one monthly budget','Split the money between two goals and test both deadlines.'],
    ['products','Pensions & savings','How much could you withdraw?','Compare NPS Tier I, Tier II and PPF at different exit ages.'],
    ['child','Education savings','What could be available at 18?','Explore education withdrawals from NPS Vatsalya and Sukanya Samriddhi.'],
    ['retire','Retirement income','How long could your savings last?','Test monthly spending and pension income against 4,000 market paths.'],
    ['epf','Workplace savings','Where do EPF credits take you?','Project passbook credits and compare the effect of an extra contribution.'],
    ['deposit','Fixed deposits','Take the interest or reinvest it?','Compare quarterly income and compounding across renewal dates.'],
    ['costs','Prices & tax','What do you get to keep?','See how inflation changes purchasing power and how much to sell for a cash target.'],
    ['evidence','Research notes','Can you trust the range?','Check the model against later outcomes and inspect its sources.'],
    ['scenarios','Scenarios','What if you retire earlier?','See how purchases, income changes and asset allocation affect your household.'],
    ['markets','Market history','How did different investments recover?','Compare actual monthly returns, losses and recovery times for equity, gold, gilts and a mix you choose.']
  ];
  $('stories').innerHTML=stories.map(([key,label,heading,desc],i)=>'<button class="story" data-view="'+key+'"><span class="eyebrow">'+String(i+1).padStart(2,'0')+' &nbsp; / &nbsp; '+label+'</span>'+inkChart(key)+'<strong>'+heading+'</strong><span class="desc">'+desc+'</span><span class="read">Explore <b>↗</b></span></button>').join('');
}
function setTheme(theme){
  if(!['light','dark','paper'].includes(theme))theme='light';
  document.documentElement.dataset.mode=theme;
  document.querySelectorAll('[data-theme]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.theme===theme));
  try{localStorage.setItem('lakshya-reading',theme);}catch{}
}
function displayPage(){
  $('reviewPage').hidden=view!=='review';
  if(view==='review')ReviewPage.open();
  $('front').hidden=view!=='home';
  $('costsPage').hidden=view!=='costs';
  const products=['products','child','retire','epf','deposit'].includes(view);
  $('schemePage').hidden=!products;
  $('scenarioPage').hidden=view!=='scenarios';
  if(view==='scenarios')ScenarioPage.open();
  $('marketPage').hidden=view!=='markets';
  $('planner').hidden=view==='review'||view==='scenarios'||view==='home'||view==='costs'||products||view==='markets';
  if(view==='markets')showMarkets();
  if(products)openProducts();
  document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===(products?'products':view==='review'?'age':view)));
  if(view==='costs'){renderPrices();renderTax();}
  return $('planner').hidden;
}
function route(){
  const dest=location.hash.slice(1);
  return ['home','plan','age','stress','compare','family','evidence','costs','products','child','retire','epf','deposit','markets','scenarios','review'].includes(dest)?dest:'home';
}
function renderPrices(){
  const start=Number($('priceStart').value),budget=Number($('priceBudget').value);
  const series=LakshyaCosts.priceHistory(start);
  const shown=series.rows;
  if(!$('priceBudget').validity.valid){$('priceSources').replaceChildren();$('priceResult').textContent='Enter a positive whole-rupee budget up to ₹100 crore.';return;}
  $('priceResult').innerHTML='<div class="eyebrow">Estimated cost · December 2025</div><div class="headlineNumber">'+rs(budget*series.factor)+'</div>'+
    '<p>Up '+pct(series.factor-1)+' since December '+start+'. That works out to '+series.annual.toFixed(2)+'% a year, compounded.</p>'+
    '<div class="priceBars">'+shown.map(v=>'<div><span>'+v.year+'</span><i style="width:'+v.pct*12+'%"></i><b>'+v.pct.toFixed(2)+'%</b></div>').join('')+'</div>'+
    '<p class="footnote">December-to-December inflation, first releases. Chaining rounded provisional rates approximates the price change. Later revisions and the costs you personally face can differ.</p>';
  $('priceSources').innerHTML=table(['December','Inflation','MoSPI release'],shown.map(v=>[v.year,v.pct.toFixed(2)+'%','<a href="'+v.source+'" target="_blank" rel="noopener noreferrer">'+v.released+' ↗</a>']));
}
let sale;
function addLot(bought='',amount='',nav=''){
  const row=document.createElement('div');
  row.className='lot';
  row.innerHTML='<label class="field">Purchased<input type="date" class="entry" required value="'+bought+'" min="2018-02-01" max="2027-03-31"></label>'+
  '<label class="field">Cost (₹)<input type="number" required step="any" min="0.01" max="1000000000" class="entry" value="'+amount+'"></label>'+
  '<label class="field">Price (₹)<input type="number" required step="any" min="0.0001" max="10000000" class="entry" value="'+nav+'"></label>'+
  '<button type="button" aria-label="Remove purchase" class="remove">×</button>';
  row.querySelector('button').onclick=()=>{row.remove();renderTax();};
  $('lots').append(row);
  if(!bought)row.querySelector('input').focus();
}
const fundRules={
  equity:'Qualifying equity fund with STT conditions met. Over 12 months counts as long term. Short gains use 20%. Only this holding type gets the annual long-term threshold.',
  debt:'Unlisted specified debt fund. Purchases from 1 April 2023 count as short term regardless of age. Earlier purchases are long term in this sale window. Enter your rate on short gains.',
  gold:'Indian exchange-listed gold ETF outside the specified fund rules. Over 12 months counts as long term. Enter your rate on short gains. Buy and sell whole units only.'
};
function resetSale(){
  $('lots').replaceChildren();
  for(const id of ['sellDate','sellNAV','used','saleTarget','saleRate'])$(id).value=$(id).defaultValue;
  $('saleMode').value='all';
  const fund=$('saleFund').value;
  addLot(fund==='debt'?'2023-03-31':'2023-04-10',300000,fund==='gold'?100:90);
  addLot('2026-04-10',100000,125);renderTax();
}
function renderTax(){
  $('saveLots').disabled=true;
  const panel=$('taxResult'),fund=$('saleFund').value,mode=$('saleMode').value;
  $('fundRule').textContent=fundRules[fund];
  $('targetLabel').textContent=mode==='net'?'Cash needed after tax':'Gross sale amount';
  for(const [id,hide] of [['used',fund!=='equity'],['saleRate',fund==='equity'],['saleTarget',mode==='all']]){
    $(id).disabled=hide;$(id).closest('label').hidden=hide;
  }
  try{
    if($('tax').querySelector('input:invalid'))throw Error('Check the highlighted fields. Use positive amounts and prices, a rate from 0 to 30% and a sale in tax year 2026–27.');
    const lots=Array.from($('lots').children,row=>{
      const [d,c,n]=row.querySelectorAll('input');return {bought:d.value,amount:Number(c.value),nav:Number(n.value)};
    });
    sale=LakshyaCosts.redeem(lots,$('sellDate').value,Number($('sellNAV').value),fund==='equity'?Number($('used').value):0,
      {fund,mode,target:Number($('saleTarget').value),rate:Number($('saleRate').value)});
    const z=sale;
    const signed=x=>x<0?'−'+rs(-x):rs(x);
    const exact=x=>x.toLocaleString('en-IN',{style:'currency',currency:'INR'});
    const units=x=>x.toLocaleString('en-IN',{maximumFractionDigits:6});
    const rounding=fund==='gold'&&mode!=='all'?(mode==='gross'?' Rounded down to whole units.':' Whole units leave '+exact(Math.max(0,z.net-z.target))+' above your cash target.'):'';
    panel.innerHTML='<div class="taxTotal"><div><div class="eyebrow">Illustrative tax</div><div class="headlineNumber">'+exact(z.tax)+'</div></div><div>Cash after estimated tax<b>'+exact(z.net)+'</b></div></div>'+
      '<p>Sell '+units(z.unitsSold)+' units for <b>'+exact(z.proceeds)+'</b>. Their original cost was '+rs(z.cost)+'.'+rounding+'</p>'+
      (z.remainingUnits>0?'<p>You keep '+units(z.remainingUnits)+' units worth '+exact(z.remainingValue)+' at this price. Their original cost was '+rs(z.remainingCost)+'.</p>':'')+
      '<h3>Oldest purchases first</h3>'+
      table(['Purchase','Units sold','Units left','Cost sold','Gain / loss'],z.rows.map(r=>[r.bought,units(r.taken),units(r.remaining),rs(r.basis),r.taken?signed(r.gain)+' · '+r.period:'—']))+
      '<h3>How the tax adds up</h3>'+
      table(['Term & rate','Gain / loss','Taxable gain','Base tax'],[['Short · '+Number((z.shortRate*100).toFixed(2))+'%',signed(z.short),rs(z.taxableShort),exact(z.shortTax)],['Long · 12.5%',signed(z.long),rs(z.taxableLong),exact(z.longTax)]])+
      '<p class="footnote">'+(z.offset?'Short loss used against long gains '+rs(z.offset)+'. ':'')+(z.long<0?'Long losses cannot reduce short gains. ':'')+
      (fund==='equity'?'Annual threshold applied '+rs(z.relief)+' · ':'')+'Health and education cess '+exact(z.cess)+'. Displayed amounts and units are rounded. The estimate sets aside tax separately from sale proceeds.</p>';
    $('saveLots').disabled=false;
  }catch(e){sale=null;panel.textContent=e.message;}
}
function initEdition(){
  $('plannerTools').append($('export'));
  let theme='light';try{theme=localStorage.getItem('lakshya-reading')||'light';}catch{}
  setTheme(theme);feature(25);buildStories();
  document.querySelectorAll('[data-theme]').forEach(el=>el.onclick=()=>setTheme(el.dataset.theme));
  document.querySelectorAll('[data-start]').forEach(el=>el.onclick=()=>feature(Number(el.dataset.start)));
  $('priceStart').innerHTML=Array.from({length:10},(_,i)=>'<option>'+(2015+i)+'</option>').join('');
  $('prices').oninput=renderPrices;
  // Keep each holding's input nodes in memory. Invalid drafts must survive a switch too.
  const drafts=new Map(),terms=['sellDate','sellNAV','saleMode','saleTarget','saleRate','used'];
  let currentFund=$('saleFund').value;
  $('tax').oninput=event=>{
    if(event.target!==$('saleFund'))return renderTax();
    drafts.set(currentFund,{rows:Array.from($('lots').children),values:terms.map(id=>$(id).value)});
    currentFund=$('saleFund').value;
    const draft=drafts.get(currentFund);
    if(!draft)return resetSale();
    $('lots').replaceChildren(...draft.rows);
    terms.forEach((id,i)=>$(id).value=draft.values[i]);
    renderTax();
  };
  $('addLot').onclick=()=>{addLot();renderTax();};
  $('resetLots').onclick=resetSale;
  const rule=LakshyaCosts.rules;
  $('taxNotes').innerHTML='<p>Use one fund in one account. Divide each purchase cost by the unit price to get units. Enter same-day purchases in execution order. Mutual fund units are modelled continuously. A cash target finds the smallest gross sale in paise or whole ETF units that covers the target. Actual execution prices, unit precision and minimum redemptions can differ.</p>'+
    '<p>Check the scheme classification for the sale year. The specified debt example assumes more than 65% in debt and money market instruments, or a qualifying fund of funds investing at least 65% in such funds, measured by annual averages of daily closing figures.</p>'+
    '<p>Within this sale, short losses can reduce long gains. Long losses cannot reduce short gains. Long gains use 12.5% without indexation after any applicable equity threshold. Enter how much of the annual ₹1,25,000 threshold you already used across qualifying holdings. Cess adds 4% to base tax.</p>'+
    '<p>Purchases start on 1 February 2018. This illustration omits grandfathering, other transactions, carried losses, brokerage, exit loads and STT charges. Do not use it to file a return.</p>'+
    '<p><a href="'+rule.law+'" target="_blank" rel="noopener noreferrer">Income-tax Act, 2025, sections 2(101), 67, 76, 108 and 196–198 ↗</a> · <a href="'+rule.finance+'" target="_blank" rel="noopener noreferrer">Finance Act, 2026 ↗</a></p>';
  $('saveLots').onclick=()=>{
    if(!sale)return;
    saveCSV([['Illustrative fund sale','2026-27'],['Order','FIFO'],['Cess rate',rule.cess],
      ['Purchase number','Purchased','Cost INR','Unit price','Term','Units held initially','Units sold','Units left','Cost sold INR','Sale INR','Gain INR'],
      ...sale.rows.map(r=>[r.lot,r.bought,r.amount,r.nav,r.period,r.units,r.taken,r.remaining,r.basis,r.value,r.gain]),
      ...Object.entries(sale).filter(([k])=>k!=='rows'),['Rates as fractions. Excludes surcharge and fees']],'lakshya-sale.csv');
  };
  resetSale();
  initBenefits();
  for(const button of document.querySelectorAll('[data-chapter]')){
    button.onclick=()=>{
      const article=$(button.dataset.chapter);
      article.querySelector('select,input').focus({preventScroll:true});
      article.scrollIntoView({block:'start'});
    };
  }
  window.addEventListener('hashchange',()=>{if(view!==route())switchTo(route(),false);});
}

function initBenefits(){
  const {limits,withdrawal,deductions}=LakshyaBenefits;
  const {law,finance}=LakshyaCosts.rules;
  const configure=(id,output,compute,describe)=>{
    const section=$(id),form=section.querySelector('form');
    const [reset,save]=section.querySelectorAll('button');
    function update(){
      save.disabled=true;save.onclick=null;
      const controls=Array.from(form.elements);
      if(id==='withdrawal'){
        for(const [name,kind] of [['rate','nps'],['service','epf']]){
          const field=form.elements[name];
          field.disabled=form.elements.kind.value!==kind;
          field.closest('label').hidden=field.disabled;
        }
      }
      try{
        const active=controls.filter(el=>!el.disabled);
        const invalid=active.find(el=>!el.validity.valid);
        if(invalid)throw Error(invalid.type==='date'?'Use a date in tax year 2026–27.':'Check '+invalid.closest('label').firstChild.textContent.toLowerCase()+' ('+invalid.min+'–'+invalid.max+').');
        const p=Object.fromEntries(active.map(el=>[el.name,el.type==='number'?el.valueAsNumber:el.value]));
        const z=compute(p);
        $(output).innerHTML=describe(p,z);
        save.onclick=()=>saveCSV([['Lakshya',id,'INR','2026-27'],...Object.entries(p),...Object.entries(z),
          [id==='withdrawal'?'Qualifying exit only. Future pension income excluded':'Deduction limits only. Sufficient qualifying income assumed']],'lakshya-'+id+'.csv');
        save.disabled=false;
      }catch(error){$(output).textContent=error.message;}
    }
    form.onsubmit=event=>event.preventDefault();
    form.oninput=update;reset.onclick=()=>{form.reset();update();};update();
  };
  const notes={
    nps:'All Citizen Tier I, joining at 30 and closing at 60. This example takes the highest immediate cash option and buys an annuity with the balance in the same tax year. It assumes deductible contributions and fully taxable excess cash. Future pension payments are outside this calculation.',
    epf:'Final settlement of a recognised fund after at least five continuous years. Count earlier employment only when the recognised fund balance transferred. This example assumes any taxable interest or employer benefits have already been accounted for.',
    ppf:'An eligible mature PPF account within scheme contribution limits. No annuity is required. Early closure and partial withdrawals are outside this example.'
  };
  configure('withdrawal','exitResult',withdrawal,(p,z)=>
    '<div class="eyebrow">Cash after estimated tax</div><div class="headlineNumber">'+rs(z.net)+'</div>'+
    '<p>'+notes[p.kind]+'</p>'+
    table(['Where the balance goes','Amount'],[['Lump sum before tax',rs(z.cash)],['Annuity purchase',rs(z.annuity)],
      ['Exempt part of lump sum',rs(z.exempt)],['Taxable part',rs(z.taxable)],['Base tax',rs(z.baseTax)],['Cess',rs(z.cess)]])+
    (p.kind==='nps'?'<p class="footnote">This assumes full cash through ₹8 lakh and 80% cash above it. The exemption is capped at 60% of the original balance. Other exit choices can change both immediate cash and tax.</p>':''));
  $('exitNotes').innerHTML='<p>The EPF service test covers the ordinary five-year case. Shorter periods can qualify under other conditions. Interest on excess contributions since April 2021 may be taxable annually. Check the fund statement separately.</p>'+
    '<p>'+official(law+'#page=595','Income-tax Act, Schedule II, items 3–6')+' · '+official(law+'#page=663','Schedule XI, Part A, paragraph 8')+' · '+
    official(law+'#page=186','Section 124')+' · '+official(limits.regulations,'PFRDA exit choices, page 31')+' · '+official(finance,'Cess')+'</p>';
  configure('deduction','deductionResult',deductions,(p,z)=>
    '<h3>Deduction limits for your contributions</h3><p>These amounts reduce eligible income. The tax you save depends on your full income and the regime you use.</p>'+
    table(['Eligible amount','Old regime','New regime'],[
      ['Other section 123 payments',rs(z.sharedOther),rs(0)],['NPS inside section 123',rs(z.sharedNps),rs(0)],
      ['Additional personal NPS',rs(z.extra),rs(0)],['Employer NPS',rs(z.oldEmployer),rs(z.newEmployer)],
      ['Total deduction ceiling',rs(z.oldTotal),rs(z.newTotal)]])+
    '<p>Under the old regime, '+rs(z.oldUnused)+' remains in the shared limit. Of your own NPS contribution, '+rs(z.oldUnclaimed)+' falls outside these deductions.</p>'+
    '<p class="footnote">Assumes sufficient eligible income and no other claims. This comparison cannot determine which regime gives you a lower tax bill.</p>');
  $('deductionNotes').innerHTML='<p>Use qualifying salary including eligible dearness allowance. Exclude other allowances and perks. Assume an ordinary salaried NPS subscriber with no Vatsalya or UPS claims.</p>'+
    '<p>Under the old regime, the first ₹50,000 of personal NPS contributions uses the separate limit. The remainder can use up to 10% of salary within the ₹1,50,000 shared limit. Employer contributions have a separate ceiling of 10% for other employers or 14% for central and state governments. In the new regime, only employer NPS is included here, capped at 14%.</p>'+
    '<p>'+official(law+'#page=185','Sections 123 and 124')+' · '+official(law+'#page=265','Section 202')+' · '+official(law+'#page=676','Schedule XV, paragraph 1(y)')+'</p>';
}