'use strict';
const Products=LakshyaProducts;
const productForms={},productResults={};
let productDraws,productTimer;
function productForm(mode){
  const child=mode==='child', d=Products.defaults[mode];
  const field=(k,title,min,max,unit='',step=1)=>
    '<label class="field">'+title+'<div class="entry">'+(unit==='₹'?'<span>₹</span>':'')+
    '<input type="number" name="'+k+'" aria-label="'+title+'" '+(k==='need'?'placeholder="Optional"':'required value="'+d[k]+'"')+' min="'+min+'" max="'+max+'" step="'+step+'">'+(unit==='%'?'<span>%</span>':'')+'</div></label>';
  const form=document.createElement('form');
  form.noValidate=true;
  form.className='schemeForm';
  form.innerHTML='<h2>Monthly plan</h2><div class="pair">'+field('age',child?'Child’s age':'Opening age',child?0:18,child?17:59)+
    field('end',child?'Check at age':'Exit at age',child?1:19,child?18:75)+'</div>'+
    field('monthly','Monthly investment',child?250:500,1000000,'₹')+
    '<div class="pair">'+field('inflation','Inflation',0,20,'%',.01)+field('fee','Extra NPS fee / yr',0,5,'%',.01)+'</div>'+
    (child?'':field('need','Cash needed at exit (optional)',0,1000000000,'₹'))+
    '<div class="allocation"><h3>Market assumptions</h3>'+
    '<label class="field">Equity share <output class="schemeWeight"></output><input name="equity" type="range" min="'+(child?50:0)+'" max="75" value="60"></label>'+
    '<p class="muted">Nifty 50 and a gilt fund stand in for market exposure. This model does not use NPS fund NAVs.</p></div>'+
    '<div class="allocation"><h3>'+(child?'Sukanya Samriddhi':'Public Provident Fund')+'</h3>'+
    field('rate','Assumed annual rate',0,15,'%',.01)+
    '<label class="check"><input type="checkbox" name="early" checked>Deposit by the fifth each month</label>'+
    (child?field('fees','Documented education cost at check age',0,1000000000,'₹')+
      '<label class="check"><input name="passed" type="checkbox">Class 10 passed by the check age</label>':'')+
    '<p class="footnote">The rate is a fixed illustration. Actual administered rates can change. '+(child?'The cost sets the withdrawal cap for Sukanya and the bill to test in both scenarios.':'PPF deposits stop after the first maturity.')+'</p></div>'+
    '<button type="button" class="sub wide schemeReset">Reset example</button>';
  form.onsubmit=e=>{e.preventDefault();updateProducts();};
  form.querySelector('.schemeReset').onclick=()=>{form.reset();updateProducts();};
  form.oninput=()=>{
    productResults[mode]=null;
    if(mode==='products'&&$('useNps'))$('useNps').disabled=true;
    showProductWeight(form);
    $('schemeExport').disabled=true;
    clearTimeout(productTimer);productTimer=setTimeout(updateProducts,120);
  };
  $('schemeInputs').append(form);
  productForms[mode]=form;
  return form;
}
function showProductWeight(form){
  const w=Number(form.elements.equity.value);
  form.querySelector('output').textContent=w+'% · '+(100-w)+'% gilt';
}
function openProducts(){
  clearTimeout(productTimer);
  const child=view==='child',ledger=Object.hasOwn(Income.defaults,view);
  $('schemeTitle').textContent=child?'A child’s education':'Retirement savings';
  $('schemeIntro').textContent=child?'Compare NPS Vatsalya with a new Sukanya Samriddhi account for an eligible girl. Check how much could be released for education.':
    'Compare All Citizen NPS Tier I, ordinary Tier II and PPF. See how the timing of an exit changes the cash available.';
  for(const el of $('schemeModes').querySelectorAll('button'))el.setAttribute('aria-pressed',el.dataset.view===view);
  if(ledger){
    $('schemeTitle').textContent=incomePages[view].title;
    $('schemeIntro').textContent=incomePages[view].intro;
    if(!productForms[view])incomeForm(view);
  }else if(!productForms[view])productForm(view);
  for(const [key,form] of Object.entries(productForms))form.hidden=key!==view;
  $('schemeExport').onclick=ledger?exportIncome:exportProducts;
  $('schemeEdit').onclick=()=>$('schemeInputs').scrollIntoView({block:'start'});
  $('schemeReturn').onclick=()=>$('schemeResult').scrollIntoView({block:'start'});
  if(ledger)updateIncome();else updateProducts();
  schemeExtras();showPensionRecords();showRecurring();showUnitLab();
  $('navPlan').hidden=view!=='products';
  if(view==='products'&&!$('navPlanFund').options.length)initNavPlan();
}
function readProductForm(form,mode=view){
  const p={mode};
  for(const k of Object.keys(Products.defaults[mode])){
    const el=form.elements[k];
    if(!el.validity.valid)throw Error('Check '+el.getAttribute('aria-label')+'. Enter '+el.min+'–'+el.max+' in steps of '+el.step+'.');
    p[k]=el.type==='checkbox'?el.checked:Number(el.value);
  }
  if(p.end<=p.age)throw Error('Choose a check age above the opening age.');
  if(p.end-p.age>40)throw Error('Choose a period of up to 40 years.');
  Products.validate(p);
  return p;
}
function updateProducts(){
  clearTimeout(productTimer);
  if(view!=='child'&&view!=='products')return;
  const form=productForms[view], panel=$('schemeResult');
  showProductWeight(form);
  $('schemeExport').disabled=true;
  try{
    const p=readProductForm(form);
    if(!data)throw Error('Rebuild the local market data to use Products.');
    if(!productDraws){
      const q={...Lab.defaults,defensive:'gilt'};
      productDraws=Lab.sample(Lab.history(data,q),q);
    }
    const z=Products.project(p,productDraws);
    productResults[view]={p,z};
    panel.innerHTML=productOutput(p,z);
    $('schemeExport').disabled=false;
    $('schemeYear').oninput=()=>readProductYear(z);
    $('schemePlot').onclick=e=>{
      const rect=$('schemePlot').getBoundingClientRect();
      $('schemeYear').value=Math.round((e.clientX-rect.left)/rect.width*z.rows.length);
      readProductYear(z);
    };
    readProductYear(z);
    $('checkCorpus').oninput=()=>checkExit(p,z);
    $('restoreCorpus').onclick=()=>{$('checkCorpus').value='';checkExit(p,z);};
    checkExit(p,z);
    if(p.mode==='products')$('useNps').onclick=()=>linkNps();
  }catch(e){
    productResults[view]=null;
    panel.replaceChildren();
    const message=document.createElement('p');message.className='productError';message.setAttribute('role','alert');
    message.textContent=e.message;panel.append(message);
    if(e instanceof TypeError||e instanceof ReferenceError)throw e;
  }
}
function productChart(p,z){
  const n=z.rows.length,values=[{balance:{mid:0},cash:{low:0,mid:0,high:0}},...z.rows];
  const max=Math.max(...values.map(x=>Math.max(x.balance.mid,x.cash.high)),1);
  const X=i=>5+690*i/n,Y=v=>205-195*v/max;
  const points=get=>values.map((row,i)=>X(i)+','+Y(get(row)));
  const line=(get,color,dash)=>'<polyline points="'+points(get).join(' ')+'" stroke="var(--'+color+')" stroke-width="3" stroke-dasharray="'+dash+'" fill="none" vector-effect="non-scaling-stroke"/>';
  const region=points(x=>x.cash.high).concat(points(x=>x.cash.low).reverse());
  const grids=[10,75,140,205].map(y=>'<path d="M5 '+y+'H695" stroke="var(--line)" stroke-dasharray="4 5"/>').join('');
  return '<section class="schemeSection"><h2>What could you take out?</h2>'+
    '<p class="muted">Tap a point or move the slider to inspect a year. Each point assumes a single request at that age with no earlier withdrawals. Amounts are before tax in future rupees.</p>'+
    '<div class="legend"><span class="tick"><i class="line"></i>Median cash</span><span class="tick"><i class="fill"></i>Middle 80% of cash</span><span class="tick"><i class="line gold"></i>Median balance</span></div>'+
    '<div class="schemeChart"><div class="chartUnits">'+[1,2/3,1/3,0].map(v=>'<span>'+short(max*v)+'</span>').join('')+'</div>'+
    '<svg id="schemePlot" viewBox="0 0 700 215" preserveAspectRatio="none" role="img" aria-label="NPS balance and available cash. Use the age slider or annual table to inspect figures.">'+grids+
    '<polygon fill="var(--soft)" points="'+region.join(' ')+'"/>'+line(x=>x.balance.mid,'gold','6 5')+line(x=>x.cash.mid,'accent','none')+
    '<line id="yearCursor" y1="6" y2="206" stroke="var(--ink)" stroke-width="2"/></svg></div>'+
    '<div class="between schemeAxis"><span>Age '+p.age+'</span><span>Age '+p.end+'</span></div>'+
    '<input type="range" aria-label="Inspect exit year" id="schemeYear" min="0" max="'+n+'" value="'+n+'">'+
    '<div class="schemeRead" id="schemeRead" aria-live="polite"></div></section>';
}
function readProductYear(z){
  const i=Number($('schemeYear').value);
  const r=i?z.rows[i-1]:{age:z.rows[0].age-1,paid:0,cash:{mid:0},balance:{mid:0}};
  const x=5+690*i/z.rows.length;
  $('yearCursor').setAttribute('x1',x);$('yearCursor').setAttribute('x2',x);
  $('schemeYear').setAttribute('aria-valuetext','Age '+r.age);
  $('schemeRead').innerHTML='<b>Age '+r.age+'</b><span>Median cash <b>'+rs(r.cash.mid)+'</b></span><span>Median balance <b>'+rs(r.balance.mid)+'</b></span><span>Paid in <b>'+rs(r.paid)+'</b></span>';
}
function checkExit(p,z){
  const input=$('checkCorpus'),box=$('exitSplit');
  if(!input.validity.valid){box.textContent='Enter a balance of ₹0 to ₹100 crore in whole rupees.';return;}
  const amount=input.value===''?z.last.balance.mid:Number(input.value);
  const x=Products.pensionExit(p.mode,amount,p.age,p.end-p.age,z.last.paid);
  const share=amount?100*x.cash/amount:0;
  const reserved=x.retained?'Kept in account':'Annuity purchase';
  box.innerHTML='<div class="between"><b>'+x.kind+'</b><span>'+rs(amount)+'</span></div>'+
    '<div class="exitBar"><i style="width:'+share+'%"></i></div>'+
    '<div class="between"><span>Cash <b>'+rs(x.cash)+'</b></span><span>'+reserved+' <b>'+rs(x.annuity+x.retained)+'</b></span></div>'+
    (x.alternative?'<p class="muted">Another choice in this band is '+rs(x.alternative.cash)+' upfront, with '+rs(x.alternative.deferred)+' for an annuity or systematic unit redemption over at least '+Products.rules.nps.specialYears+' years.</p>':'');
}
function productOutput(p,z){
  const child=p.mode==='child',r=z.last,s=z.savings;
  const title=child?'NPS Vatsalya':'NPS Tier I';
  const cell=(label,amount,hint)=>'<div class="stat"><span class="label">'+label+'</span><b title="'+rs(amount)+'">'+short(amount)+'</b><small>'+hint+'</small></div>';
  const format=(label,paid,balance,cash,desc)=>'<div class="productRow"><h3>'+label+'</h3><div><span>Paid in</span>'+rs(paid)+'</div><div><span>Balance</span>'+rs(balance)+'</div><div><span>Cash</span><b>'+rs(cash)+'</b></div><p>'+desc+'</p></div>';
  const npsDesc=child&&p.end<18?'First qualifying education request. After three years the ceiling is 25% of contributions, capped by the balance.':'Exit under the illustrated rules. Any annuity purchase is separate from immediate cash.';
  const note=child?'For an eligible girl, documented costs can limit a first education withdrawal.':'First eligible withdrawal or full mature balance. Assumes no loan or prior withdrawals.';
  return '<div class="schemeLead"><div class="eyebrow">'+title+' &nbsp; / &nbsp; Age '+p.end+' &nbsp; / &nbsp; Pre-tax scenario</div>'+
    '<div class="metrics">'+cell('Median cash',r.cash.mid,'At check age')+cell('Worth today',r.today,'Median cash after inflation')+
    cell('Median balance',r.balance.mid,'Before withdrawal')+cell('Paid in',r.paid,'Level payments')+'</div>'+
    '<p class="muted">'+number.format(z.n)+' simulated paths drawn from 18 years of paired market data. The middle 80% of cash outcomes run from <b>'+short(r.cash.low)+' to '+short(r.cash.high)+'</b>. These are scenarios, not guaranteed outcomes.</p></div>'+
    (child?'':'<div class="nextIncome"><div><b>Turn these savings into monthly income</b><p>Carry the simulated cash and annuity amounts into the retirement test.</p></div><button type="button" id="useNps" class="sub">Test retirement →</button></div>')+
    productChart(p,z)+coverageSection(p,z)+
    '<section class="schemeSection"><h2>One monthly amount, different rules</h2>'+
    '<p class="muted">Each row uses the same starting payment as an alternative. Compare deposits too, as some accounts stop accepting them earlier. NPS figures are medians.</p>'+
    format(title,r.paid,r.balance.mid,r.cash.mid,npsDesc)+
    (child?'':z.tier2?format('NPS Tier II',r.paid,r.balance.mid,r.balance.mid,'Ordinary Tier II assumes an existing active Tier I account and the same investment mix. Excludes tax-saving variants.'):'<p class="schemeNotice">For this level-payment example, Tier II needs at least ₹1,000 to open. Tier I remains available.</p>')+
    (s.reason?'<p class="schemeNotice">'+s.reason+'</p>':format(s.label,s.paid,s.balance,s.cash,s.kind+'. '+note)+
    '<p class="muted">'+s.label+' deposits stop after year '+s.depositYears+'. At an assumed '+p.rate+'% rate, the balance at maturity in year '+s.maturity+' is <b>'+rs(s.rows[s.maturity].balance)+'</b> if deposits continue as scheduled with no withdrawals.'+
    (s.paid<r.paid?' The '+rs(r.paid-s.paid)+' difference in deposits by the check age is left uninvested and excluded.':'')+'</p>')+'</section>'+
    '<section class="schemeSection"><h2>Check a single '+title+' balance</h2>'+
    '<p class="muted">Try a different balance at age '+p.end+' to check the rules. This does not change your projection. The split at the median balance can differ from the median of cash outcomes because each path is assessed separately.</p>'+
    '<div class="exitTool"><div><label class="field">Balance at check age<div class="entry"><span>₹</span><input id="checkCorpus" type="number" min="0" max="1000000000" step="1" placeholder="'+number.format(r.balance.mid)+'"></div></label>'+
    '<button id="restoreCorpus" class="text">Use median balance</button></div><div id="exitSplit" aria-live="polite"></div></div>'+
    table(['Route at check age','Paths','Share'],Object.entries(z.routes).map(([kind,count])=>[kind,number.format(count),pct(count/z.n)]))+'</section>'+
    '<details class="schemeSection"><summary>Year-by-year amounts</summary>'+
    table(['Age','Paid in','Median balance','Cash 10th','Median cash','Cash 90th','Cash today'],z.rows.map(v=>[v.age,rs(v.paid),rs(v.balance.mid),rs(v.cash.low),rs(v.cash.mid),rs(v.cash.high),rs(v.today)]))+
    (s.reason?'':'<h3>'+s.label+' through '+(s.rows.length-1)+' years without withdrawals</h3>'+table(['Year','Paid in','Interest','Balance'],s.rows.slice(1).map(v=>[v.year,rs(v.paid),rs(v.interest),rs(v.balance)])))+'</details>'+
    productNotes(child);
}

function coverageSection(p,z){
  const c=z.coverage;
  if(!c)return '';
  const bar=(label,count)=>'<div class="budgetBar"><span>'+label+'</span><div><i style="width:'+(100*count/z.n)+'%"></i></div><b>'+pct(count/z.n)+'</b></div>';
  const savings=z.savings;
  return '<section class="schemeSection" id="cashCoverage">'+
    header('Would the cash cover '+short(c.need)+'?', 'A one-time cost of '+rs(c.need)+' at age '+p.end+', entered in future rupees. The bars compare the full '+(p.mode==='child'?'Vatsalya':'Tier I')+' balance with the immediate cash allowed under the example rules.')+
    bar('Balance covers it',c.balanceHits)+bar('Cash covers it',c.cashHits)+
    '<p class="muted">'+number.format(c.balanceHits-c.cashHits)+' of '+number.format(z.n)+' paths have enough in the account but too little immediate cash.'+
    (c.cashHits<z.n?' When cash falls short, the average gap is <b>'+rs(c.meanMiss)+'</b>.':'')+'</p>'+
    (z.tier2?'<p class="muted">With unrestricted Tier II withdrawals, '+pct(c.balanceHits/z.n)+' of paths cover this amount.</p>':'')+
    (savings.reason?'':'<p class="muted">'+savings.label+' under the assumed rate '+(savings.cash>=c.need?'covers the cost.':'leaves a gap of '+rs(c.need-savings.cash)+'.')+'</p>')+
    '</section>';
}
function productNotes(child){
  const rules=Products.rules,a=rules.nps,v=rules.vatsalya;
  const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
  const text=child?
    '<p>Vatsalya assumes a new account for an eligible Indian minor. A first education request before age 18 requires at least three years in the scheme. The model uses 25% of deposits, limited by the balance. It assumes documents and approval, with no earlier requests.</p>'+
    '<p>At 18 the example assumes fresh KYC and an immediate exit. A balance strictly below ₹8 lakh is taken in full. At ₹8 lakh or above, 80% is taken as cash and 20% buys an annuity. Continuing in NPS or waiting until 21 is outside this example.</p>'+
    '<p>Sukanya assumes a new account for an eligible girl under 10, deposits for 15 years and maturity after 21 years. A first education request requires age 18 or passing Class 10. The example limits it to the lower of documented costs and half the previous financial year’s closing balance. No early closure is modelled.</p>'+
    '<p>'+link(v.source,'PFRDA Vatsalya guidelines, sections 9 and 13')+' · '+link(v.notice,'Effective from 23 February 2026')+' · '+link(rules.ssy.source,'Sukanya scheme, sections 3–5 and 8–9')+'</p>':
    '<p>Resident Indian citizen entering the non-government All Citizen common scheme before age 60. Normal exit is assumed at age 60 or after 15 years, whichever comes first. The illustration takes balances up to ₹8 lakh in full. Above that it uses the general 80% cash and 20% annuity option. For balances above ₹8 lakh through ₹12 lakh the single-balance tool also shows an alternative with up to ₹6 lakh upfront.</p>'+
    '<p>On a premature Tier I exit, balances up to ₹5 lakh are taken in full. Above that amount 20% is taken as cash and 80% buys an annuity. Ordinary Tier II assumes an active Tier I account and unrestricted withdrawal. Its opening amount is at least ₹1,000. Employer, government, tax-saving and special schemes are excluded.</p>'+
    '<p>PPF assumes a new April account. A first withdrawal at the start of year seven or later is limited to half the lower of the previous and fourth preceding year-end balances. At the end of 16 full years, maturity is assumed. A retained balance earns interest without further payments.</p>'+
    '<p>'+link(a.source,'PFRDA All Citizen rules')+' · '+link(a.exits,'NPS Trust exit options')+' · '+link(a.minimumSource,'Account minimums')+' · '+link(rules.ppf.source,'PPF scheme, sections 4–5, 7 and 11')+'</p>';
  return '<details class="schemeSection prose"><summary>Assumptions, eligibility and official rules</summary>'+text+
    '<p>Rules reviewed '+rules.reviewed+'. Future rates and rules may change. These comparisons assume valid accounts and no other deposits using up scheme limits. Annual interest on small savings uses monthly eligible balances and is rounded to the nearest rupee. The check occurs just after the financial year closes. Ages advance in whole years from April.</p>'+
    '<p>The pension illustration uses beginning-of-month deposits and monthly rebalancing. It samples two-year blocks of paired monthly Nifty 50 total returns and SBI Gilt Fund Regular Growth returns from 2008–2025. It applies the extra cost as a monthly factor. This proxy omits corporate debt, actual scheme NAVs, individual transaction charges and changes in allocation. The equity slider sets model weights only.</p>'+
    '<p>Tax, tax benefits, payment processing times and income from an annuity are excluded. The tool does not determine eligibility or recommend a product. The examples use a maximum 40-year projection and stop by 75 for adults.</p></details>';
}
function exportProducts(){
  const result=productResults[view];
  if(!result||$('schemeExport').disabled)return;
  const {p,z}=result;
  const rows=[['Lakshya product scenarios','Pre-tax INR'],['Rules reviewed',Products.rules.reviewed],
    ...Object.entries(p),['Paths',z.n],['Seed',Lab.seed],['Equity SHA256',data.sha256],['Gilt SHA256',data.gilt.hash],
    ['Underlying proxy','Nifty 50 and SBI Gilt Fund Regular Growth'],['Deposits','Start of month'],
    ['Age','Paid INR','Balance 10th','Median balance','Balance 90th','Cash 10th','Median cash','Cash 90th','Median cash today','Route at median balance','Cash at median balance','Annuity at median balance','Retained at median balance'],
    ...z.rows.map(v=>[v.age,v.paid,v.balance.low,v.balance.mid,v.balance.high,v.cash.low,v.cash.mid,v.cash.high,v.today,v.atMedian.kind,v.atMedian.cash,v.atMedian.annuity,v.atMedian.retained]),
    ['Route at check age','Count'],...Object.entries(z.routes)];
  if(z.coverage)rows.push(['One-time amount in future INR',z.coverage.need],['Balance covers amount - paths',z.coverage.balanceHits],
    ['Cash covers amount - paths',z.coverage.cashHits],['Mean gap among cash misses INR',z.coverage.meanMiss]);
  if(z.tier2)rows.push(['Ordinary Tier II median cash at check age',z.last.balance.mid]);
  const s=z.savings;
  if(s.reason)rows.push([s.label,s.reason]);
  else rows.push([s.label,'No withdrawals during accumulation'],['Cash on first request at check age',s.cash],['Request type',s.kind],
    ['Year','Paid INR','Interest INR','Balance INR'],...s.rows.slice(1).map(v=>[v.year,v.paid,v.interest,v.balance]));
  saveCSV(rows,'lakshya-'+view+'-age-'+p.end+'.csv');
}