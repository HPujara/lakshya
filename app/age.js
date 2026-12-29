'use strict';
// By age keeps its own form, output and sampling state. The goal form is never read.
let ageConfig,ageResult,ageDraws,pinnedMix=null,pinnedResult=null;
const ageDefaults=ByAge.defaults;
const ageNames={age:'Current age',end:'Project to age',eq:'Nifty 50 equity',gold:'Gold ETF',gilt:'Gilt fund',cash:'Fixed rate',ppf:'New PPF',
  eqStart:'Equity balance',goldStart:'Gold balance',giltStart:'Gilt balance',cashStart:'Fixed balance',step:'Yearly step-up',inflation:'Inflation',
  fixed:'Fixed return',fee:'Extra costs / yr',ppfRate:'PPF rate assumption',block:'Years per block',pause:'Pause (months)',expense:'One-off expense',
  shock:'Shock year',crash:'Late equity fall',flat:'Flat equity years',extraInflation:'Extra inflation'};
const ageLabels=['Nifty 50 equity','Gold ETF','SBI Gilt · Regular Growth','Fixed rate','PPF'];
function ageField(k,compact=false){
  const [min,max]=ByAge.limits[k];
  const rate=['fee','ppfRate','step','inflation','fixed','crash','extraInflation'].includes(k);
  const money=['eq','gold','gilt','cash','ppf','eqStart','goldStart','giltStart','cashStart','expense'].includes(k);
  const step=rate&&k!=='crash'?'0.05':k==='ppf'?50:1;
  const title=ageNames[k];
  return '<label class="field '+(compact?'amountField':'')+'"><span>'+title+'</span><div class="entry">'+(money?'<span>₹</span>':'')+
    '<input type="number" inputmode="'+(rate?'decimal':'numeric')+'" required min="'+min+'" max="'+max+'" step="'+step+'" id="age-'+k+'" value="'+ageDefaults[k]+'" aria-label="'+title+'">'+
    (rate?'<span>'+(k==='extraInflation'?'pp':'%')+'</span>':'')+'</div></label>';
}
const agePair=(a,b)=>'<div class="pair">'+ageField(a)+ageField(b)+'</div>';
function initAge(){
  $('ageForm').innerHTML='<div class="between"><h2>Your investments</h2><span class="local">INR</span></div>'+agePair('age','end')+
    '<div class="allocation"><div class="between"><h3>Monthly investments</h3></div>'+
    ByAge.monthlyKeys.map(k=>ageField(k,true)).join('')+
    '<div class="between ageTotal"><span>Starting monthly total</span><b id="ageTotal"></b></div><div id="mixControls"></div></div>'+
    '<div id="ppfInputs" hidden>'+ageField('ppfRate')+
    '<label class="check"><input type="checkbox" checked id="age-early">Deposit by the fifth of each month</label>'+
    '<label class="check"><input type="checkbox" id="age-extend">Continue deposits in five-year extensions</label>'+
    '<p class="footnote">New April account. Use ₹500–₹12,500 monthly in ₹50 steps. PPF stays level. No other PPF deposits are assumed.</p></div>'+
    agePair('step','inflation')+'<p class="minor ageHint" id="ageStepNote"></p>'+
    '<details><summary>Existing balances</summary>'+['eqStart','goldStart','giltStart','cashStart'].map(k=>ageField(k,true)).join('')+'</details>'+
    '<details><summary>Rates &amp; assumptions</summary>'+agePair('fixed','fee')+ageField('block')+
    '<p class="footnote">Extra annual costs apply to equity, gold, gilt and fixed savings. Use 1–3 consecutive years per historical block.</p></details>'+
    '<details id="ageStress"><summary>Stress settings</summary>'+agePair('pause','shock')+ageField('expense')+agePair('crash','flat')+ageField('extraInflation')+
    '<p class="footnote">The pause affects flexible deposits at the start of the shock year. Expenses come out at year end. A late fall replaces equity returns in the penultimate year.</p>'+
    btn('age-clear','Clear shocks','sub wide')+'</details>'+
    '<p class="footnote">This projection is separate from My goal. Switching views preserves both sets of inputs.</p>';
  $('ageForm').onsubmit=e=>{e.preventDefault();draw();};
  $('ageForm').oninput=()=>{clearTimeout(timer);timer=setTimeout(draw,220);};
}
function resetAge(){
  pinnedMix=pinnedResult=null;
  $('ageForm').reset();
  $('ageForm').querySelectorAll('details').forEach(el=>el.open=false);
  real=false;draw();window.scrollTo(0,0);
}
function readAge(){
  const p={};
  const hasPPF=Number($('age-ppf').value)>0||pinnedMix?.ppf>0;
  $('ppfInputs').hidden=!hasPPF;$('age-ppfRate').disabled=!hasPPF;
  for(const k of Object.keys(ageDefaults)){
    const el=$('age-'+k);
    if(!el.disabled && !el.validity.valid)throw new Error('Check '+ageNames[k]+'. Use '+el.min+'–'+el.max+' in steps of '+el.step+'.');
    p[k]=el.disabled?ageDefaults[k]:el.type==='checkbox'?el.checked:Number(el.value);
  }
  ByAge.validate(p);
  return p;
}
function ageStats(p,z){
  const factor=Lab.scale(p,z.years);
  const cell=(name,value,desc)=>'<div class="stat"><span class="label">'+name+'</span><b title="'+rs(value)+'">'+short(value)+'</b><small>'+desc+'</small></div>';
  return '<div class="metrics ageStats">'+cell('Median at '+p.end,z.mid,'Future rupees')+
    cell('Worth today',z.mid/factor,'Median purchasing power')+
    cell('Paid in',z.paid,'Including opening savings')+
    cell('Median growth',z.gain,'After costs, before tax')+'</div>';
}
function ageChart(p,z){
  const f=real?Lab.scale(p,z.years):1;
  return box('<div class="between stack"><h2>Wealth from age '+p.age+' to '+p.end+'</h2><div class="segment"><button data-action="nominal" aria-pressed="'+!real+'">Future ₹</button><button data-action="real" aria-pressed="'+real+'">Today’s ₹</button></div></div>'+
  '<div class="legend"><span class="tick"><i class="line"></i>Median balance</span><span class="tick"><i class="fill"></i>Middle 80%</span><span class="tick"><i class="line gold"></i>Paid in</span>'+(pinnedMix?'<span class="tick"><i class="pinnedKey"></i>Pinned median</span>':'')+'</div>'+
  '<div class="chart"><svg id="plot" class="plot" tabindex="0" role="img" aria-label="Investment value by age. Use arrow keys to inspect yearly balances and paid-in amounts."></svg><div id="tip" hidden></div></div>'+
  '<div class="chartNote">At age '+p.end+', the middle 80% of simulated balances span <b>'+short(z.low/f)+' to '+short(z.high/f)+'</b> in '+(real?'today’s':'future')+' rupees. '+(real?'Paid in shows cumulative nominal deposits divided by inflation to each age.':'')+'</div>');
}
function mixControls(){
  $('mixControls').innerHTML=pinnedMix?
    '<div class="between"><b>Pinned '+rs(Object.values(pinnedMix).reduce((a,b)=>a+b,0))+'/mo</b>'+btn('age-unpin','Unpin','text')+'</div>'+
    '<p class="footnote">Change the amounts above to compare both mixes on the chart. All other inputs apply to both.</p>'+btn('age-restore','Restore pinned amounts','sub wide'):
    btn('age-pin','Pin monthly mix to compare','sub wide');
}
function mixComparison(p,z){
  if(!pinnedMix)return '';
  const other=pinnedResult;
  const gap=Math.round(z.mid-other.mid);
  const title=gap?'Current median is '+rs(Math.abs(gap))+(gap>0?' higher':' lower')+' at '+p.end:'Same median at '+p.end;
  const line=(label,a,b)=>[label,rs(a),rs(b)];
  const rows=ByAge.monthlyKeys.map((key,i)=>line(ageLabels[i]+' / mo',pinnedMix[key],p[key]));
  const f=Lab.scale(p,z.years);
  rows.push(line('Total paid in',other.paid,z.paid),line('10th percentile',other.low,z.low),line('Median',other.mid,z.mid),
    line('90th percentile',other.high,z.high),line('Median today',other.mid/f,z.mid/f));
  if(p.ppf||pinnedMix.ppf)rows.push(line('Median excluding locked PPF',other.available,z.available));
  if(p.expense)rows.push(['Expense missed',pct(other.missed),pct(z.missed)]);
  return box('<div id="mixComparison"><div class="eyebrow">Monthly investment comparison</div>'+
    header(title,'Only starting monthly deposits differ. Opening balances, ages, rates, step-ups, shocks and sampled years are shared. The difference includes changes in deposits and growth.')+
    table(['Investment or result','Pinned','Current'],rows)+
    '<p class="footnote">Total paid in includes opening balances. The headline compares future rupees before tax. The chart’s range and paid-in line describe the current mix.</p></div>');
}
function ageIncomeLink(p,z){
  if(p.end<19||p.end>85)return '';
  const message=z.ppf.locked?'This excludes PPF until maturity. No later PPF withdrawal is assumed.':'This includes any PPF eligible for full withdrawal.';
  return '<div class="nextIncome"><div><b>How long could these savings last?</b><p>Test spending from age '+p.end+' using all '+number.format(z.n)+' current balances. '+(p.ppf?message:'')+'</p></div>'+
    '<button type="button" id="useAgeBalances" data-action="age-retire" class="sub">Test retirement →</button></div>';
}
function ageCashNote(p,z){
  if(!p.ppf)return '';
  const note=z.ppf.locked?'The PPF balance has not reached its next full maturity. Excluding it leaves a median of '+rs(z.available)+' in the other accounts.':'The PPF balance has reached a full maturity date in this illustration.';
  return box(header('PPF at age '+p.end+' · '+rs(z.ppf.amount),note)+
    '<p class="muted">First maturity is modelled at age '+(p.age+16)+'. '+(p.extend?'Deposits continue in assumed five-year extensions.':'Deposits stop after the sixteenth financial year. The retained balance continues to earn the assumed rate.')+
    ' Partial withdrawals, premature closure and loans are excluded. PPF deposits continue during pauses.</p>','highlight');
}
function compareAge(p,z){
  const total=p.eq+p.gold+p.gilt+p.cash, start=p.eqStart+p.goldStart+p.giltStart+p.cashStart;
  const variant=(k,label)=>{
    const q={...p,eq:0,gold:0,gilt:0,cash:0,eqStart:0,goldStart:0,giltStart:0,cashStart:0,[k]:total,[k+'Start']:start};
    const res=ByAge.run(q,ageDraws,false);
    return [label,short(res.low),short(res.mid),short(res.high),short(res.mid/Lab.scale(q,res.years))];
  };
  if(!total&&!start)return '';
  if(total>1e7||start>1e9)return box(header('Allocation comparison unavailable','The combined amount exceeds the single-account limit for the comparison.'));
  const choices=[['Your mix',short(z.low),short(z.mid),short(z.high),short(z.mid/Lab.scale(p,z.years))],
    variant('eq','All equity'), variant('gold','All gold ETF'),variant('gilt','All gilt fund'),variant('cash','All fixed')];
  return box(header('Same money, different investments','Move the starting balances and monthly deposits among the four flexible accounts. PPF stays unchanged. Each row uses the same market paths and stresses.')+
    table(['Flexible mix','10th','Median','90th','Median today'],choices)+'<p class="footnote">The first three figures are in future rupees. The last adjusts the median for inflation. Single-asset rows illustrate concentration, without assessing suitability.</p>');
}
function ageBreakdown(p,z){
  const rows=z.assets.flatMap((x,i)=>x.paid?[[ageLabels[i],rs(x.paid),short(x.low),short(x.mid),short(x.high)]]:[]);
  return box(header('Account balances at '+p.end,'Deposits stay in their own accounts. Individual medians may not add up to the median of the combined portfolio.')+
    table(['Account','Paid in','10th','Median','90th'],rows.concat([['Combined',rs(z.paid),short(z.low),short(z.mid),short(z.high)]]))+
    '<p class="footnote">Figures are pre-tax, in future rupees. Growth equals ending wealth plus expenses covered, less opening balances and deposits.</p>');
}
function ageTests(p,z){
  const cases=[['No shocks',{}],['Six-month pause',{pause:6}],['One-off ₹2 lakh expense',{expense:200000}],['35% late equity fall',{crash:35}],['Inflation +2 points',{extraInflation:2}]];
  const rows=cases.map(([name,change],i)=>{
    const q={...p,pause:0,expense:0,crash:0,flat:0,extraInflation:0,shock:Math.min(p.shock,z.years),...change};
    const a=ByAge.run(q,ageDraws,false);
    return [btn('age-case'+i,name,'text'),short(a.paid),short(a.mid),short(a.mid/Lab.scale(q,a.years)),pct(a.missed)];
  });
  return box(header('Test a change','Select a row to replace the active shocks. The pause and expense use year '+Math.min(p.shock,z.years)+'. The expense draws from fixed savings, then the gilt fund, gold and equity.')+
    table(['Scenario','Paid in','Median','Worth today','Expense missed'],rows)+
    '<p class="footnote">A market fall is applied to equity in the first month of year '+Math.max(1,z.years-1)+', followed by zero equity growth that year. PPF is excluded from emergency spending.</p>');
}
function ageSensitivity(p,z){
  if(!(p.eq+p.gold+p.eqStart+p.goldStart))return '';
  const rows=[1,2,3].map(block=>{
    const q={...p,block};
    const res=p.block===block?z:ByAge.run(q,ByAge.paths(data,q),false);
    return [block+' year'+(block===1?'':'s'),short(res.low),short(res.mid),short(res.high)];
  });
  // Apply the same annual return drag to both risky assets without changing cash or PPF.
  const haircut=series=>series.map(year=>year.map(x=>100*((1+x/100)*.97**(1/12)-1)));
  const lower=ByAge.run(p,{...ageDraws,equity:haircut(ageDraws.equity),gold:haircut(ageDraws.gold)},false);
  return box(header('If markets grow more slowly','Reducing each year’s equity and gold growth factors by 3% puts the median at '+short(lower.mid)+' versus '+short(z.mid)+' in the selected scenario. The fixed and PPF rates stay the same.')+
    '<p class="footnote">A separate test changes the number of historical years drawn together, using unmodified returns. These ranges show how much the sampling method matters.</p>'+
    table(['Block length','10th','Median','90th'],rows));
}
function ageDetails(p,z){
  return box('<details><summary>Year-by-year projection</summary>'+
    table(['Age','Paid in','10th','Median','90th','Median today'],z.bands.map(row=>[row.age,rs(row.paid),rs(row.low),rs(row.mid),rs(row.high),rs(row.mid/Lab.scale(p,row.y))]))+'</details>')+
    box('<details class="prose"><summary>How to interpret this projection</summary>'+
    '<p>We resample the same years for Nifty 50 total returns, SBI Gilt Fund Regular Growth NAV and the GOLDBEES ETF price, using 216 aligned months from January 2008 to December 2025. The gold series uses market closes adjusted for splits and bonuses. It excludes any cash distributions. Gold is a single ETF proxy. The fixed rate is an assumption.</p>'+
    '<p>The gilt fund is one historical example. Its NAV can fall and already reflects fund expenses. Extra costs apply separately to all flexible holdings. <a href="'+data.gilt.source+'" target="_blank" rel="noopener noreferrer">SBI factsheet</a></p><p>Flexible deposits enter at month end. PPF starts in April and earns simple monthly interest on eligible balances, credited annually. The chosen rate is held constant for illustration. Each sampled 12-month sequence represents a plan year. Seasonal effects are not modelled.</p>'+
    '<p>All figures exclude taxes. The historical sample is short and can give optimistic or pessimistic projections, especially over several decades. No future balance is guaranteed.</p>'+
    '<p><a target="_blank" rel="noopener noreferrer" href="'+data.gold.source+'">Gold series</a> · <a target="_blank" rel="noopener noreferrer" href="'+ByAge.rules.source+'">PPF scheme rules</a> · <a href="docs/methods.md">Calculation notes</a></p></details>');
}
function drawAge(){
  $('title').textContent='Wealth by age';$('kicker').textContent='Investment projection';
  $('edit').textContent='Edit investments ↓';$('ageTotal').textContent='—';$('ageStepNote').textContent='';
  mixControls();
  const p=ageConfig=readAge();
  if(!ageDraws||ageDraws.block!==p.block) ageDraws=ByAge.paths(data,p);
  const z=ageResult=ByAge.run(p,ageDraws);
  pinnedResult=pinnedMix?ByAge.compareMonthly(p,ageDraws,pinnedMix):null;
  $('title').textContent='Your savings at '+p.end;
  $('ageTotal').textContent=rs(p.eq+p.gold+p.gilt+p.cash+p.ppf);
  const finalFlexible=(p.eq+p.gold+p.gilt+p.cash)*(1+p.step/100)**(z.years-1);
  const lastPPF=p.extend||z.years<=16?p.ppf:0;
  $('ageStepNote').textContent='The scheduled monthly amount in year '+z.years+' is '+rs(finalFlexible+lastPPF)+', before pauses. Set step-up to 0% for flat flexible deposits.';
  $('badge').textContent='4,000 scenarios · '+z.years+' yr';
  $('error').textContent='';$('export').disabled=false;
  const applied=['pause','expense','crash','flat','extraInflation'].filter(key=>p[key]>0);
  $('notice').innerHTML=applied.length?'Active · '+applied.map(k=>ageNames[k]+' '+(k==='expense'?rs(p[k]):p[k])).join(' · ')+btn('age-clear','Clear shocks','text'):'';
  if(p.gilt||p.giltStart)$('notice').innerHTML+=(applied.length?'<br>':'')+'Gilt fund example · SBI Gilt Fund, Regular Growth. Its NAV can rise or fall.';
  if(z.missed)$('notice').innerHTML+='<br>Insufficient flexible savings for the expense in '+pct(z.missed)+' of paths. The simulation spends the available amount only.';
  $('results').innerHTML=ageStats(p,z);
  $('body').innerHTML='<div class="sensitivity">'+(z.years>18?'This '+z.years+'-year projection resamples 18 years of market data. ':'Based on 18 years of paired market data. ')+'The range shows scenarios, not a guaranteed outcome.</div>'+
    ageChart(p,z)+'<div class="nextIncome"><div><b>Compare two monthly mixes</b><p>Inspect each age, ask about the figures and save a report.</p></div><button class="sub" data-view="review">Open dashboard →</button></div>'+mixComparison(p,z)+ageCashNote(p,z)+ageIncomeLink(p,z)+ageBreakdown(p,z)+priceComparison(p,z,'age')+compareAge(p,z)+ageTests(p,z)+box(episodePanel())+ageSensitivity(p,z)+ageDetails(p,z);
  chart();
}
function ageAction(action){
  if(action==='age-retire'){linkIncome('age');return;}
  if(action==='age-pin'){
    try{pinnedMix=ByAge.monthlyMix(readAge());}catch{draw();return;}
    draw();return;
  }
  if(action==='age-unpin'){pinnedMix=null;draw();return;}
  if(action==='age-restore'){
    for(const [k,v] of Object.entries(pinnedMix))$('age-'+k).value=v;
    draw();return;
  }
  const changes=[{}, {pause:6}, {expense:200000}, {crash:35}, {extraInflation:2}];
  const patch=changes[Number(action.slice(8))]||{};
  for(const key of ['pause','expense','crash','flat','extraInflation'])$('age-'+key).value=patch[key]||0;
  if(ageResult)$('age-shock').value=Math.min(Number($('age-shock').value)||1,ageResult.years);
  draw();window.scrollTo(0,0);
}
function ageCSV(){
  const p=ageConfig,z=ageResult;
  return [['Lakshya','Wealth by age before tax'],['Seed',Lab.seed],['Paths',z.n],['Equity gold SHA256',data.gold.hash],['Gilt SHA256',data.gilt.hash],
    ...Object.entries(p),['Expense miss share',z.missed],['PPF before full maturity',z.ppf.locked],
    ['Median growth INR',z.gain],['Median excluding unmatured PPF INR',z.available],
    ['Account','Paid in INR','10th INR','Median INR','90th INR'],
    ...z.assets.map((v,i)=>[ageLabels[i],v.paid,v.low,v.mid,v.high]),
    ['Age','Paid in INR','10th INR','Median INR','90th INR','Median in current INR'],
    ...z.bands.map(v=>[v.age,v.paid,v.low,v.mid,v.high,v.mid/Lab.scale(p,v.y)]),
    ...(pinnedMix?[
      ['Pinned monthly mix INR','All other inputs shared'],...Object.entries(pinnedMix),
      ['Pinned expense miss share',pinnedResult.missed],['Pinned median excluding unmatured PPF INR',pinnedResult.available],
      ['Age','Pinned paid in INR','Pinned 10th INR','Pinned median INR','Pinned 90th INR','Pinned median in current INR','Current minus pinned median INR'],
      ...pinnedResult.bands.map(v=>[v.age,v.paid,v.low,v.mid,v.high,v.mid/Lab.scale(p,v.y),z.bands[v.y].mid-v.mid])
    ]:[]),...episodeCSV()];
}