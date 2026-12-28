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
  if(kind==='plan'||kind==='age'){
    const vals=steps.map(t=>.02+.9*t**2.4);
    const median=path(vals);
    svg+='<path d="'+median+'L340 100H0Z" fill="var(--soft)"/>'+line(median);
    svg+=line(path(steps.map(t=>kind==='plan'?.35+t*.36:t*.32)),'var(--ink)',1.7);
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
    ['stress','Stress tests','What if 2008 happened again?','Replay three market years, explore starting dates or test a pause in income.'],
    ['compare','Portfolio comparison','What changes with the mix?','Compare equity, fixed growth and a gilt fund on the same market history.'],
    ['family','Family budget','Two goals, one monthly budget','Split the money between two goals and test both deadlines.'],
    ['products','Pensions & savings','How much could you withdraw?','Compare NPS Tier I, Tier II and PPF at different exit ages.'],
    ['child','Education savings','What could be available at 18?','Explore education withdrawals from NPS Vatsalya and Sukanya Samriddhi.'],
    ['retire','Retirement income','How long could your savings last?','Test monthly spending and pension income against 4,000 market paths.'],
    ['epf','Workplace savings','Where do EPF credits take you?','Project passbook credits and compare the effect of an extra contribution.'],
    ['deposit','Fixed deposits','Take the interest or reinvest it?','Compare quarterly income and compounding across renewal dates.'],
    ['costs','Prices & tax','What do you get to keep?','Explore a decade of inflation and the tax on an equity fund sale.'],
    ['evidence','Research notes','Can you trust the range?','Check the model against later outcomes and inspect its sources.']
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
  $('front').hidden=view!=='home';
  $('costsPage').hidden=view!=='costs';
  const products=['products','child','retire','epf','deposit'].includes(view);
  $('schemePage').hidden=!products;
  $('planner').hidden=view==='home'||view==='costs'||products;
  if(products)openProducts();
  document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===(products?'products':view)));
  if(view==='costs'){renderPrices();renderTax();}
  return $('planner').hidden;
}
function route(){
  const dest=location.hash.slice(1);
  return ['home','plan','age','stress','compare','family','evidence','costs','products','child','retire','epf','deposit'].includes(dest)?dest:'home';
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
  '<label class="field">NAV (₹)<input type="number" required step="any" min="0.0001" max="10000000" class="entry" value="'+nav+'"></label>'+
  '<button type="button" aria-label="Remove purchase" class="remove">×</button>';
  row.querySelector('button').onclick=()=>{row.remove();renderTax();};
  $('lots').append(row);
  if(!bought)row.querySelector('input').focus();
}
function resetSale(){
  $('lots').replaceChildren();
  for(const id of ['sellDate','sellNAV','used'])$(id).value=$(id).defaultValue;
  addLot('2023-04-10',300000,90);addLot('2026-04-10',100000,125);renderTax();
}
function renderTax(){
  $('saveLots').disabled=true;
  const panel=$('taxResult');
  try{
    if($('tax').querySelector('input:invalid'))throw Error('Check the dates, amount, NAV and threshold. Sales must fall in tax year 2026–27.');
    const lots=Array.from($('lots').children,row=>{
      const [d,c,n]=row.querySelectorAll('input');return {bought:d.value,amount:Number(c.value),nav:Number(n.value)};
    });
    sale=LakshyaCosts.redeem(lots,$('sellDate').value,Number($('sellNAV').value),Number($('used').value));
    const z=sale;
    const signed=x=>x<0?'−'+rs(-x):rs(x);
    panel.innerHTML='<div class="taxTotal"><div><div class="eyebrow">Illustrative tax</div><div class="headlineNumber">'+rs(z.tax)+'</div></div><div>Balance after this tax<b>'+rs(z.net)+'</b></div></div>'+
      '<p>'+rs(z.proceeds)+' sale proceeds on '+rs(z.cost)+' invested. '+(z.short<0?'Short-term losses reduce positive long-term gains first. ':'')+(z.long<0?'Long-term losses cannot reduce short-term gains.':'')+'</p>'+
      table(['Holding period','Gain / loss','Taxable gain','Base tax'],[['Up to 12 months',signed(z.short),rs(z.taxableShort),rs(z.shortTax)],['Over 12 months',signed(z.long),rs(z.taxableLong),rs(z.longTax)]])+
      '<p class="footnote">Long-term relief applied '+rs(z.relief)+' · Health and education cess '+rs(z.cess)+'. Figures rounded for display. Assumes no surcharge, including where high income could trigger it. No fees or transaction levies are deducted.</p>';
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
  $('tax').oninput=renderTax;
  $('addLot').onclick=()=>{addLot();renderTax();};
  $('resetLots').onclick=resetSale;
  const rule=LakshyaCosts.rules;
  $('taxNotes').innerHTML='<p>For qualifying equity-oriented funds, the model applies 20% to short-term gains and 12.5% to long-term gains above the remaining ₹1.25 lakh annual threshold. It includes 4% cess on base tax. Same-year short-term losses can offset long-term gains. Long-term losses are kept out of the short-term result.</p>'+
    '<p>The calculation assumes all units are sold, every purchase was made on or after 1 February 2018 and cost equals the entered amount. It omits grandfathering, unused basic exemption, rebates, surcharge, other transactions, carried losses, brokerage, exit loads and STT charges. It is a simplified scenario, not a tax filing calculation.</p>'+
    '<p><a href="'+rule.law+'" target="_blank" rel="noopener noreferrer">Income-tax Act, 2025, sections 2(101), 108, 196 and 198 ↗</a> · <a href="'+rule.finance+'" target="_blank" rel="noopener noreferrer">Finance Act, 2026 ↗</a></p>';
  $('saveLots').onclick=()=>{
    if(!sale)return;
    saveCSV([['Illustrative equity redemption','2026-27'],['Sale date',$('sellDate').value],['Sale NAV',Number($('sellNAV').value)],['Threshold used',Number($('used').value)],
      ['Purchased','Cost INR','Purchase NAV','Term','Sale INR','Gain INR'],...sale.rows.map(r=>[r.bought,r.amount,r.nav,r.period,r.value,r.gain]),
      ...Object.entries(sale).filter(([k])=>k!=='rows'),['Excludes surcharge and fees']],'lakshya-sale.csv');
  };
  resetSale();
  window.addEventListener('hashchange',()=>{if(view!==route())switchTo(route(),false);});
}