'use strict';
const Income=LakshyaIncome;
let retirementPaths,retirementFirst;
const incomePages={
  retire:{title:'Retirement income',intro:'How long could your money cover the bills? Start with your own balances or use each of the 4,000 outcomes from the Tier I example.'},
  epf:{title:'Your EPF balance',intro:'Use the credits in your provident fund passbook to see how monthly contributions and annual interest could add up.'},
  deposit:{title:'Fixed deposits',intro:'Compare taking quarterly interest with leaving it invested. See what a change in the rate at renewal could mean for your savings.'}
};
function incomeForm(mode){
  const defaults=Income.defaults[mode],form=document.createElement('form');
  form.className='schemeForm incomeForm';form.noValidate=true;
  const input=(key,label,min=0,max=1000000000,suffix='₹')=>
    '<label class="field">'+label+'<div class="entry">'+(suffix==='₹'?'<span>₹</span>':'')+
    '<input type="number" required name="'+key+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="'+(suffix==='%'?'.01':'1')+'" value="'+defaults[key]+'">'+
    (suffix==='%'?'<span>%</span>':'')+'</div></label>';
  const rate=(key,label,max=20)=>input(key,label,0,max,'%');
  const years=(key,label,min,max)=>input(key,label,min,max,'');
  const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
  const note=t=>'<p class="footnote">'+t+'</p>';
  const heading=t=>'<h3 class="allocation">'+t+'</h3>';
  const inflation=rate('inflation','Annual inflation');
  let body='';
  if(mode==='retire'){
    body='<h2>Retirement plan</h2><label class="field">Opening balances<select name="source"><option value="manual">Enter my own amounts</option><option value="nps">Use NPS Tier I paths</option></select></label>'+
      pair(years('age','Start age',19,85),years('end','End age',20,100))+
      '<div id="manualRetirement">'+input('cash','Investable savings at start')+input('annuity','Separate annuity purchase')+
      note('Exclude the annuity purchase from investable savings to avoid counting it twice.')+'</div>'+
      '<div id="linkedRetirement" hidden>'+note('Uses the exit age and the full cash and annuity split of each Tier I path. The cash-needs check is not a deduction.')+
      '<button type="button" class="text" data-view="products">Edit Tier I assumptions →</button></div>'+
      rate('payout','Assumed annual annuity payout')+input('pension','Other monthly pension',0,1e7)+
      heading('Spending in retirement')+input('spend','First monthly spending',1,1e7)+inflation+
      note('Enter amounts in rupees at the start of retirement. Spending rises each year. Pension amounts stay level.')+
      heading('Invested balance')+pair(years('equity','Equity (%)',0,100),rate('fee','Annual fee',5))+
      note('The remainder follows a gilt fund. The extra fee is spread across the year.')+
      heading('One-time cost')+input('expense','Expense in future rupees')+years('when','Retirement year of expense',1,40);
  }else if(mode==='epf'){
    body='<h2>Passbook credits</h2>'+input('opening','Opening balance in April')+
      input('employee','Employee EPF per month',0,1e6)+input('employer','Employer EPF per month',0,1e6)+
      note('Use amounts credited to EPF. Exclude the employer’s separate EPS pension contribution. No name or account number is needed.')+
      heading('Future credits')+input('extra','Extra monthly contribution',0,1e6)+rate('raise','Yearly rise in regular credits')+
      note('The extra payment stays level. Enter zero if it is already included above.')+
      heading('Assumptions')+years('years','Full financial years',1,45)+rate('rate','Assumed annual interest')+inflation;
  }else{
    body='<h2>Deposit terms</h2>'+input('amount','Initial deposit',1)+rate('rate','Annual rate quoted')+
      pair(years('term','Term in years',1,10),years('renewals','Renewals',0,3))+rate('renewRate','Annual rate on renewal')+
      note('Each renewal lasts the same number of years. A renewal rate of zero means no further interest.')+
      inflation+heading('Same bank')+input('other','Other eligible balances')+
      note('Include the same ownership category across branches. These balances are held constant in the insurance illustration.');
  }
  form.innerHTML=body+'<button class="sub wide schemeReset" type="button">Reset example</button>';
  form.onsubmit=e=>{e.preventDefault();updateIncome();};
  form.querySelector('.schemeReset').onclick=()=>{
    if(mode==='retire')form.elements.age.readOnly=false;
    form.reset();updateIncome();
  };
  form.oninput=event=>{
    clearTimeout(productTimer);
    $('schemeExport').disabled=true;
    if(mode==='retire'){
      syncFunding(form);
      if(event.target===form.elements.source&&form.elements.source.value==='nps'&&form.elements.end.valueAsNumber<=form.elements.age.valueAsNumber){
        form.elements.end.value=Math.min(100,form.elements.age.valueAsNumber+30);
      }
    }
    productTimer=setTimeout(updateIncome,170);
  };
  $('schemeInputs').append(form);
  productForms[mode]=form;
}
function linkNps(){
  if(!productForms.retire)incomeForm('retire');
  const form=productForms.retire;
  form.elements.source.value='nps';
  const age=Number(productForms.products.elements.end.value);
  form.elements.end.value=Math.min(100,age+30);
  switchTo('retire');
}
function syncFunding(form){
  const linked=form.elements.source.value==='nps';
  $('manualRetirement').hidden=linked;
  $('linkedRetirement').hidden=!linked;
  const age=form.elements.age;
  if(linked&&!age.readOnly)age.dataset.manual=age.value;
  if(!linked&&age.readOnly)age.value=age.dataset.manual||60;
  age.readOnly=linked;
  if(linked)age.value=productForms.products?.elements.end.value??Products.defaults.products.end;
  form.elements.cash.disabled=form.elements.annuity.disabled=linked;
  form.elements.when.disabled=Number(form.elements.expense.value)===0;
}
function npsOpening(){
  if(productResults.products)return productResults.products;
  const p=productForms.products?readProductForm(productForms.products,'products'):{mode:'products',...Products.defaults.products};
  if(!productDraws){
    const q={...Lab.defaults,defensive:'gilt'};
    productDraws=Lab.sample(Lab.history(data,q),q);
  }
  return productResults.products={p,z:Products.project(p,productDraws)};
}
function updateIncome(){
  clearTimeout(productTimer);
  if(!Object.hasOwn(Income.defaults,view))return;
  const form=productForms[view],panel=$('schemeResult');
  $('schemeExport').disabled=true;
  try{
    const p={};
    if(view==='retire')syncFunding(form);
    if(view==='deposit')form.elements.renewRate.disabled=Number(form.elements.renewals.value)===0;
    for(const key of Object.keys(Income.defaults[view])){
      const el=form.elements[key];
      if(!el.disabled&&!el.validity.valid)throw Error('Check '+el.getAttribute('aria-label')+'. Enter '+el.min+'–'+el.max+' in steps of '+el.step+'.');
      p[key]=el.disabled?(key==='when'?1:0):Number(el.value);
    }
    let z,source=null;
    if(view==='retire'){
      if(!data)throw Error('Run Build and test.cmd to prepare the market history.');
      if(form.elements.source.value==='nps'){
        try{source=npsOpening();}catch(e){throw Error('Review the For myself inputs first. '+e.message);}
      }
      if(p.end<=p.age||p.end-p.age>40)throw Error('Choose an end age between '+(p.age+1)+' and '+Math.min(p.age+40,100)+'.');
      if(!retirementPaths){
        const q={...Lab.defaults,defensive:'gilt'};
        const history=Lab.history(data,q);
        retirementPaths=Lab.sample(history,q,Lab.paths,Income.seed);
        retirementFirst=history[2008-data.gilt.start];
      }
      z=Income.compare(p,retirementPaths,source?.z.openings,retirementFirst);
      panel.innerHTML=retireOutput(p,z,source);
    }else{
      z=Income[view](p);
      panel.innerHTML=view==='epf'?epfOutput(p,z):depositOutput(p,z);
    }
    const {read,rows}=chartSpec(view,p,z);
    const slider=$('incomeYear'),svg=$('incomeChart');
    slider.oninput=()=>{
      const i=Number(slider.value);
      const x=5+690*i/rows.length;
      $('incomeCursor').setAttribute('x1',x);$('incomeCursor').setAttribute('x2',x);
      $('incomeRead').innerHTML=read(rows[i-1]);
      slider.setAttribute('aria-valuetext',$('incomeRead').innerText.replaceAll('\n',' '));
    };
    slider.oninput();
    svg.onclick=e=>{
      const rect=svg.getBoundingClientRect();
      slider.value=Math.round(rows.length*(e.clientX-rect.left)/rect.width);
      slider.oninput();
    };
    productResults[view]={p,z,source:source?.p};
    $('schemeExport').disabled=false;
  }catch(e){
    productResults[view]=null;
    const message=document.createElement('p');message.className='productError';message.setAttribute('role','alert');message.textContent=e.message;
    panel.replaceChildren(message);
    if(e instanceof TypeError||e instanceof ReferenceError)throw e;
  }
}
function incomeLead(title,items,description){
  return '<section class="schemeLead"><div class="eyebrow">'+title+' &nbsp; / &nbsp; Pre-tax</div><div class="metrics">'+
    items.map(([name,value,note])=>'<div class="stat"><span class="label">'+name+'</span><b>'+value+'</b><small>'+note+'</small></div>').join('')+
    '</div><p class="muted">'+description+'</p></section>';
}
function chartSpec(mode,p,z){
  const summary=(label,values)=>'<b>'+label+'</b>'+values.map(([key,value])=>'<span>'+key+' <b>'+value+'</b></span>').join('');
  if(mode==='retire')return {rows:z.rows,first:1,label:'Age '+p.age,end:'Age '+p.end,legends:['All payments met so far'],unit:pct,
    primary:r=>r.funded/z.n,read:r=>summary('Age '+r.age,[['Funded',pct(r.funded/z.n)],['Monthly need',rs(r.spend)],['Median left',rs(r.mid)]])};
  if(mode==='epf')return {rows:z.rows,first:p.opening,label:'Opening',end:'Year '+p.years,legends:['Projected balance','Without extra deposits'],unit:short,
    primary:r=>r.balance,secondary:r=>r.base,read:r=>summary('Year '+r.year,[['Interest',rs(r.interest)],['Balance',rs(r.balance)],['Without extra',rs(r.base)]])};
  return {rows:z.rows,first:p.amount,label:'Opening',end:'Quarter '+z.rows.length,legends:['Reinvested','Principal + payouts held as cash'],unit:short,
    primary:r=>r.balance,secondary:r=>p.amount+r.paid,read:r=>summary('Quarter '+r.quarter,[['Rate',r.apr+'%'],['Reinvested',rs(r.balance)],['Payout this quarter',rs(r.distribution)]])};
}
function incomeChart(mode,p,z,title,desc){
  const s=chartSpec(mode,p,z);
  const primary=[s.first,...s.rows.map(s.primary)];
  const second=s.secondary?[s.first,...s.rows.map(s.secondary)]:[];
  const max=Math.max(...primary,...second,1);
  const points=values=>values.map((v,i)=>(5+690*i/s.rows.length)+','+(205-195*v/max)).join(' ');
  const line=points(primary);
  const secondary=second.length?'<polyline points="'+points(second)+'" fill="none" stroke="var(--gold)" stroke-dasharray="5 4" stroke-width="2" vector-effect="non-scaling-stroke"/>':'';
  return '<section class="schemeSection">'+header(title,desc)+
    '<div class="legend">'+s.legends.map((name,i)=>'<span class="tick"><i class="line '+(i?'gold':'')+'"></i>'+name+'</span>').join('')+'</div>'+
    '<div class="schemeChart"><div class="chartUnits">'+[1,2/3,1/3,0].map(x=>'<span>'+s.unit(max*x)+'</span>').join('')+'</div>'+
    '<svg id="incomeChart" viewBox="0 0 700 215" preserveAspectRatio="none" role="img" aria-label="'+title+' Use the slider to inspect amounts.">'+
    '<polygon fill="var(--soft)" opacity=".55" points="5,205 '+line+' 695,205"/>'+
    [10,75,140,205].map(y=>'<path d="M5 '+y+'H695" stroke="var(--line)" stroke-dasharray="4 4"/>').join('')+
    '<polyline points="'+line+'" fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/>'+secondary+
    '<line id="incomeCursor" y1="5" y2="206" stroke="var(--ink)" stroke-width="2"/></svg></div>'+
    '<div class="between schemeAxis"><span>'+s.label+'</span><span>'+s.end+'</span></div>'+
    '<input type="range" aria-label="Inspect the schedule" id="incomeYear" min="1" max="'+s.rows.length+'" value="'+s.rows.length+'">'+
    '<div class="schemeRead" id="incomeRead" aria-live="polite"></div></section>';
}

function official(url,label){
  return '<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
}
function retireOutput(p,z,source){
  const example=source?'Linked to NPS Tier I':'Manual opening balances';
  const detail=source?'Each path starts with its Tier I cash and a separate annuity purchase. The illustration uses '+rs(source.p.monthly)+' per month from age '+source.p.age+' to '+source.p.end+'.':'Investable savings and the annuity purchase are separate amounts at retirement.';
  const receipts=z.purchase.high>0?' The assumed annual annuity payout is '+p.payout+'% on a median purchase of '+rs(z.purchase.mid)+'.':'';
  const timing=z.firstMiss?'Among paths that miss a payment, the median first miss falls in retirement month '+z.firstMiss+', at age '+(p.age+Math.floor((z.firstMiss-1)/12))+'.':'Every path covered the full schedule.';
  const tests=z.tests.map((t,i)=>[i===1?'Spend '+rs(Math.max(1,Math.round(p.spend*.9)))+' initially':t.name,pct(t.share),short(t.median),rs(t.extra)]);
  return incomeLead(example,[
    ['Fully funded',pct(z.share),number.format(z.hits)+' of '+number.format(z.n)+' paths'],
    ['Opening cash',short(z.opening.mid),'Median invested at '+p.age],
    ['Monthly income',short(z.income.mid),'Median fixed receipts'],
    ['Median left',short(z.final.mid),'At age '+p.end]
  ],detail+receipts+(p.pension?' Other pension income is '+rs(p.pension)+' per month.':''))+
  incomeChart('retire',p,z,'How long is spending covered?', 'The line tracks the share of paths that have paid every bill. '+timing)+
  '<section class="schemeSection">'+header('What changes the outcome?', 'Each test reuses the same market paths. The last column shows the additional investable cash at retirement needed for at least 90% of these paths to cover every bill.')+
    table(['Test','Funded','Median left','Extra for 90%'],tests)+
    '<p class="footnote">The 2008 test replaces the first retirement year with twelve paired equity and gilt returns. This is a stress scenario. The 90% figure is measured on the simulation sample and is not a guarantee.</p></section>'+
    '<details class="schemeSection"><summary>Annual spending and balances</summary>'+
    table(['Age at end','Spend / mo','Extra bill','Funded','10th','Median','90th','Mean unpaid'],z.rows.map(r=>[r.age,rs(r.spend),rs(r.expense),pct(r.funded/z.n),rs(r.low),rs(r.mid),rs(r.high),rs(r.meanGap)]))+
    '<p class="footnote">Mean unpaid is the average shortfall in that year across all paths. Remaining balances exclude annuity capital.</p></details>'+
    '<details class="schemeSection prose"><summary>Timing, market history and pension limits</summary>'+
    '<p>Each month starts with level pension receipts. Withdraw only the gap to planned spending before investment growth. Spending increases annually. A one-time cost falls in the first month of its selected year. Surplus pension is left outside the portfolio. An unfunded bill permanently counts as a miss, without borrowing.</p>'+
    '<p>The annual annuity payout is a user assumption divided into 12 payments. It represents no provider quote or investment return. The illustration assumes payment throughout the selected term. Actual terms, payout frequency, taxes, survivor benefits and return of purchase price are excluded. '+official(Income.sources.annuity,'PFRDA annuity purchase and payment rules')+'</p>'+
    '<p>4,000 paths sample two-year blocks of monthly Nifty 50 and SBI Gilt Fund Regular Growth returns from 2008–2025. The mix is rebalanced monthly with a fee adjustment. Retirement draws have a separate seed from accumulation. Long projections repeat this limited history. The linked model uses simulated Tier I outcomes, not actual NPS NAVs.</p></details>';
}
function epfOutput(p,z){
  const r=z.last;
  return incomeLead('EPF · '+p.years+' years',[
    ['Closing balance',short(r.balance),'Including opening amount'],
    ['Worth today',short(r.today),'After assumed inflation'],
    ['New credits',short(r.credits),'Employee + employer'],
    ['Interest added',short(z.earned),'Over the projection']
  ],'Starting from '+rs(p.opening)+', the first monthly credit is '+rs(p.employee+p.employer+p.extra)+'. This illustration assumes '+p.rate+'% annual interest throughout.')+
  incomeChart('epf',p,z,'What do extra payments add?', 'An extra '+rs(p.extra)+' each month adds '+rs(z.extraPaid)+' in deposits and '+rs(z.extraGrowth)+' in additional interest over this period.')+
    '<section class="schemeSection">'+header('Where the balance comes from','Opening balance and all credits are shown separately from the interest credited at year end.')+
    table(['Source','With extra','Regular only'],[
      ['Opening balance',rs(p.opening),rs(p.opening)],
      ['Employee credits',rs(z.rows.reduce((s,v)=>s+v.employee,0)),rs(z.rows.reduce((s,v)=>s+v.employee,0))],
      ['Employer EPF',rs(z.rows.reduce((s,v)=>s+v.employer,0)),rs(z.rows.reduce((s,v)=>s+v.employer,0))],
      ['Extra payments',rs(z.extraPaid),rs(0)],
      ['Interest',rs(z.earned),rs(z.earned-z.extraGrowth)],
      ['Final balance',rs(r.balance),rs(r.base)]])+'</section>'+
    '<details class="schemeSection"><summary>Annual passbook illustration</summary>'+
    table(['Year','Employee','Employer','Extra','Interest','Balance','Worth today'],z.rows.map(v=>[v.year,rs(v.employee),rs(v.employer),rs(v.extra),rs(v.interest),rs(v.balance),rs(v.today)]))+'</details>'+
    '<details class="schemeSection prose"><summary>How interest and contributions work</summary>'+
    '<p>Start with the April opening balance. Each new credit earns interest from the following month. The illustration sums eligible monthly balances, applies one twelfth of the assumed annual rate and rounds the annual credit to a whole rupee. '+official(Income.sources.epf,'EPFO text on monthly running balances')+'</p>'+
    '<p>We use actual passbook credit amounts as inputs. They are assumed to continue for full financial years. Regular employee and employer credits grow by the selected rate each year, rounded monthly. Extra contributions stay level. This does not calculate statutory payroll deductions, EPS benefits, withdrawal eligibility, tax or future notified rates. It excludes missed payments and withdrawals.</p></details>';
}
function depositOutput(p,z){
  const r=z.last,limit=Income.sources.insuranceCap;
  const when=z.firstExcess===null?'The combined balance stays within the illustrated limit at every quarter end.':
    z.firstExcess===0?'The combined balance already exceeds the illustrated limit on opening.':'The combined balance first exceeds the illustrated limit at the end of quarter '+z.firstExcess+'.';
  return incomeLead('Fixed deposit · '+(r.quarter/4)+' years',[
    ['Reinvested',short(r.balance),'At final maturity'],
    ['Interest earned',short(r.balance-p.amount),'With compounding'],
    ['Quarterly income',short(z.rows[0].distribution),'First term · payout option'],
    ['Interest paid out',short(r.paid),'All quarters combined']
  ],p.renewals?'After the first '+p.term+'-year term, the model renews '+p.renewals+' time'+(p.renewals===1?'':'s')+' at '+p.renewRate+'%. Keeping the initial rate would give '+rs(z.unchanged)+' at final maturity.':'There is no renewal. The opening rate applies to the whole illustration.')+
    incomeChart('deposit',p,z,'Take the interest or let it compound?', 'The payout option returns the original principal at final maturity. Its dashed line adds all earlier quarterly payouts without earning interest on them.')+
    '<section class="schemeSection">'+header('At each maturity','The reinvestment option rolls principal and interest into the next term. The payout option renews just the principal.')+
    table(['End year','Term rate','Reinvested','Payouts to date'],z.cycles.map(v=>[v.quarter/4,v.apr+'%',rs(v.balance),rs(v.paid)]))+
    '<p class="muted">In today’s rupees, the reinvested result is '+rs(r.today)+'. The value of the payout stream plus returned principal is '+rs(r.payoutPV)+' when each cash flow is discounted at '+p.inflation+'% annual inflation.</p></section>'+
    '<section class="schemeSection">'+header('How much sits above the insurance limit?',when)+
    '<div class="exitBar"><i style="width:'+Math.min(100,100*limit/(r.balance+p.other))+'%"></i></div>'+
    '<div class="between depositKey"><span>Within limit <b>'+rs(Math.min(limit,r.balance+p.other))+'</b></span><span>Above limit <b>'+rs(r.excess)+'</b></span></div>'+
    '<p class="footnote">At final maturity, the reinvested deposit and other eligible balances total '+rs(r.balance+p.other)+'. This assumes one insured bank and the same depositor, right and capacity across all branches. The '+rs(limit)+' limit includes principal and interest. This is an exposure illustration, not a claim determination. '+official(Income.sources.insurance,'DICGC deposit insurance guide')+'</p></section>'+
    '<details class="schemeSection"><summary>Quarterly schedule</summary>'+table(['Quarter','Rate','Interest added','Reinvested','Payout','Above limit'],z.rows.map(v=>[v.quarter,v.apr+'%',rs(v.earned),rs(v.balance),rs(v.distribution),rs(v.excess)]))+'</details>'+
    '<details class="schemeSection prose"><summary>Deposit assumptions and limits</summary><p>We use whole quarters and one quarter of the nominal annual rate per quarter. Reinvestment earns interest on accumulated interest. Payouts leave the deposit at each quarter end. The illustrative rates are editable, not bank offers. Actual dates, rounding, premature closure, withholding and tax can change receipts. '+official(Income.sources.deposit,'SBI example of quarterly interest conventions')+'</p></details>';
}
function exportIncome(){
  const saved=productResults[view];
  if(!saved||$('schemeExport').disabled)return;
  const {p,z,source}=saved;
  const csv=[['Lakshya',view,'Illustrative pre-tax INR'],['Sources reviewed',Income.sources.reviewed],...Object.entries(p)];
  if(view==='retire'){
    csv.push(['Source',source?'NPS paths':'Manual'],['Retirement seed',Income.seed],['Paths',z.n],
      ['Equity SHA256',data.sha256],['Gilt SHA256',data.gilt.hash]);
    if(source)csv.push(['Accumulation seed',Lab.seed],...Object.entries(source).map(([k,v])=>['NPS '+k,v]));
    csv.push(['Median opening investment INR',z.opening.mid],['Median annuity purchase INR',z.purchase.mid],
      ['Median monthly receipts INR',z.income.mid],['Fully funded paths',z.hits],
      ['Median first missed month among misses',z.firstMiss??'None'],
      ['Test','Funded share','Median ending balance INR','Extra for 90 percent INR'],
      ...z.tests.map(t=>[t.name,t.share,t.median,t.extra]));
  }else if(view==='deposit')csv.push(['Insurance limit',Income.sources.insuranceCap],['First quarter above limit',z.firstExcess??'None'],
    ['Unchanged rate ending balance',z.unchanged]);
  else csv.push(['Extra credited',z.extraPaid],['Interest from extra',z.extraGrowth]);
  csv.push(Object.keys(z.rows[0]),...z.rows.map(Object.values));
  saveCSV(csv,'lakshya-'+view+'.csv');
}