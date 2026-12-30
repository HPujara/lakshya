'use strict';
const ScenarioPage=(()=>{
  let tab='life',active=null,delay,exportRows,allocationKey,allocationResult;
  const saved={};
  const introductions={
    life:'Compare two timelines for the same household. Change retirement, savings or one-off expenses while keeping market paths aligned.',
    allocation:'Explore equity, gold and gilt mixes under your limits. Compare five ways to choose a mix and the cost of moving towards it.',
    stability:'How much does chance move the result? Eight runs use the same example plans and different random draws.'
  };
  const metricNames={joint:'Both goals met',wealth:'Median at 60',coverage:'All retirement bills met',miss:'First unpaid month'};
  const modelNames={blocks:'Two-year blocks',regime:'Two volatility states',tails:'Tail stress'};
  const classes=['Equity','Gold','Gilt'];
  const heading=t=>'<h3 class="allocation">'+t+'</h3>';
  const note=t=>'<p class="footnote">'+t+'</p>';
  const detail=(t,body)=>'<details><summary>'+t+'</summary>'+body+'</details>';
  const section=(t,intro,body)=>'<section class="caseSection">'+header(t,intro)+body+'</section>';
  const cards=items=>'<div class="studyCards">'+items.map(([k,v])=>'<div><b>'+v+'</b><span>'+k+'</span></div>').join('')+'</div>';
  const f=(x,n=2)=>x.toFixed(n);
  const mix=w=>w.map(v=>f(100*v,0)).join(' / ');
  const diffPP=x=>(x>0?'+':'')+f(100*x,2)+' pp';
  const links=()=>'<div class="caseLinks"><button type="button" class="text" data-view="plan">Edit My goal ↗</button> <button type="button" class="text" data-view="family">Edit Family ↗</button></div>';
  function field(key,label,min=0,max=1e9,step=1){
    const life=tab==='life',v=(life?Life:Allocation).defaults[key];
    if(life){
      [min,max]=Life.limits[key];
      if(['raise','inflation'].includes(key))step=.01;
    }
    return '<label class="field">'+label+'<input class="entry" type="number" required name="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>';
  }
  function controls(){
    if(tab==='stability')return '';
    if(tab==='allocation'){
      const percent=(key,label)=>field(key,label,0,100,.01);
      return '<h2>Portfolio limits</h2>'+field('maxEq','Equity ceiling (%)',0,100,5)+field('maxGold','Gold ceiling (%)',0,100,5)+field('minGilt','Gilt minimum (%)',0,100,5)+
        note('The grid uses 5% steps. All three weights sum to 100%.')+links()+
        heading('Move to a new mix')+'<label class="field">Target method<select name="method">'+['Minimum variance','Risk parity','Max diversification','Minimum CVaR','Goal coverage'].map((t,i)=>'<option value="'+i+'" '+(i===4?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
        field('holding','Current portfolio (₹)')+percent('currentEq','Current equity (%)')+percent('currentGold','Current gold (%)')+note('The remainder is in gilt.')+
        field('contribution','New cash (₹)')+field('taxBudget','Tax budget (₹)')+percent('levy','Illustrative tax rate (%)')+
        heading('Gain as a share of value')+note('For example, a ₹100 holding that cost ₹80 has a 20% gain share. Enter zero for a loss.')+
        percent('gainEq','Equity (%)')+percent('gainGold','Gold (%)')+percent('gainGilt','Gilt (%)');
    }
    return '<h2>Change the timeline</h2>'+field('earlier','Retire this many years earlier')+field('longer','Extra years in retirement¹')+
      note('¹ Extends the final age. Retiring earlier adds further years.')+
      field('boost','Extra retirement saving / mo (₹)')+field('raise','Pay growth change (points)')+
      detail('Home purchase',field('homeYear','Purchase year')+field('down','Down payment (₹)')+field('mortgage','New monthly EMI (₹)')+field('term','New loan term (years)')+note('Enter future amounts outside the two goals. Instalments start in the purchase month.'))+
      detail('Pay interruption & medical bill',field('lost','First month off work')+field('duration','Months without pay')+field('medicalYear','Medical bill year')+field('medical','Medical bill in future ₹')+note('Month 1 is the start of the Family budget. Overlapping pay interruptions count once.'))+
      detail('Change in inflation',field('priceYear','First year with changed growth')+field('inflation','Cost growth change (points)')+note('Applied after the specified year to living costs and retirement spending. Goal inflation is unchanged.'))+
      heading('Shared assumptions')+field('age','Current age')+field('retire','Original retirement age')+field('end','Original end age')+field('opening','Separate retirement savings (₹)')+
      field('saving','Retirement saving / mo (₹)')+field('spend','Retirement spending today / mo (₹)')+field('pension','Pension at retirement / mo (₹)')+
      '<label class="check"><input type="checkbox" name="sweep" checked> Invest cash above the reserve at retirement</label>'+
      note('Enter retirement savings separately from Family cash and both goal balances. Home and medical costs are additional.')+links();
  }
  function inputs(){
    const settings={};
    for(const field of active.elements){
      if(!field.name)continue;
      if(!field.validity.valid)throw Error('Check '+field.closest('label').firstChild.textContent+'. Use '+field.min+' to '+field.max+' in steps of '+field.step+'.');
      settings[field.name]=field.type==='checkbox'?field.checked:field.tagName==='SELECT'?Number(field.value):field.valueAsNumber;
    }
    return settings;
  }
  function pairs(z){return Object.entries(z).map(([k,v])=>[k,v]);}
  let householdStory;
  function life(c){
    const p=read(),h=budgetInputs();
    if(document.querySelector('#familyForm :invalid'))throw Error('Review the inputs in Family.');
    const second={years:+$('otherYears').value,target:+$('otherCost').value,saved:+$('otherSaved').value};
    const first=Math.round(p.sip*Number($('split').value)/100);
    const fd=$('linkFD').checked?currentDeposit():null;
    const {base:a,change:b,gained,lost}=Life.compare(data,c,h,p,second,first,fd);
    const result=(key,fn=rs)=>[fn(a[key]),fn(b[key])];
    const row=(title,fn)=>[title,fn(a),fn(b)];
    const summary=[
      row('Retire at',s=>c.age+s.work),row('Through age',s=>c.age+s.total),
      row('Cash transferred at retirement',s=>rs(s.sweep)),['Retirement deposits',...result('saved')],
      ['Median starting pot',...result('opening')],['Lower tenth at retirement',...result('low')],
      row('First retirement bill',s=>rs(s.bills[0])),['First goal met',...result('one',pct)],
      ['Second goal met',...result('two',pct)],['Both goals met',...result('goals',pct)],
      ['All retirement bills paid',...result('coverage',pct)],row('First unpaid working month',s=>s.ledger.firstGap||'None'),
      row('First unpaid retirement month¹',s=>s.miss??'None'),['Everything funded',...result('complete',pct)]];
    const warnings=[a,b].map((s,i)=>s.ledger.firstGap?'<p class="caseWarning">'+(i?'Changed':'Original')+' timeline has a bill shortfall in '+s.ledger.firstGap+'. All paths miss the full household test.</p>':'').join('');
    const outcome=section('Can you fund both goals and retirement?',number.format(a.n)+' paired paths · '+h.start+' start · All household bills must fit as well.',
      cards([['Original timeline',pct(a.complete)],['Changed timeline',pct(b.complete)],['Difference',diffPP(b.complete-a.complete)]])+warnings+
      '<p class="muted">'+gained+' paths switch to fully funded. '+lost+' go the other way. Both timelines use the same market return in each calendar month.</p>'+
      table(['Measure','Original','Changed'],summary)+note('¹ Median month after retirement among paths with a missed bill. Amounts are nominal and before tax.'));
    const flow=t=>t.ledger.rows.map(r=>[r.date,rs(r.salary),rs(r.home+r.medical),rs(r.one+r.two),rs(r.retirement),rs(r.cash),rs(r.gap)]);
    const annual=s=>Array.from({length:s.work},(_,i)=>s.ledger.rows.slice(i*12,i*12+12).reduce((v,r)=>v+r.retirement,0));
    const x=annual(a),y=annual(b),max=Math.max(...x,...y,1);
    const marks=x.map((v,i)=>{
      const left=i*700/x.length,w=700/x.length;
      return [v,y[i]||0].map((value,k)=>'<rect x="'+(left+w*(.08+.43*k))+'" width="'+(.39*w)+'" y="'+(178-170*value/max)+'" height="'+(170*value/max)+'" fill="var('+(k?'--gold':'--accent')+')"/>').join('');
    }).join('');
    const bars=section('What reaches the retirement account?', 'Annual deposits after household bills, the reserve and both goal contributions. The highest bar represents '+rs(max)+'.',
      '<div class="legend"><span class="tick"><i class="line"></i>Original</span><span class="tick"><i class="line gold"></i>Changed</span></div>'+
      '<svg class="lifePlot" viewBox="0 0 700 180" preserveAspectRatio="none" role="img" aria-label="Annual deposits until retirement">'+marks+'</svg>'+
      '<div class="between schemeAxis"><span>Age '+c.age+'</span><span>Age '+c.retire+'</span></div>'+
      detail('Annual amounts',table(['Age at start','Original','Changed'],x.map((v,i)=>[c.age+i,rs(v),i<y.length?rs(y[i]):'Retired'])))+
      detail('Changed working months',table(['Month','Pay','Home + health','Goals','Retirement','Cash left','Gap'],flow(b)))+
      detail('Changed retirement bills',table(['Month¹','Age','Living','Home','Health','Old loan','Due'],b.later.map(r=>[r.month,r.age,rs(r.regular),rs(r.home),rs(r.medical),rs(r.loan),rs(r.due)]))+note('¹ Months counted from the first Family budget month. Pension income offsets these totals.')));
    const linked=section('Shared inputs','These amounts come from My goal and Family. Editing the scenario above leaves those plans intact.',
      table(['Assumption','Value'],[['Take-home pay',rs(h.pay)],['Annual pay rise',h.raise+'%'],['Cost growth',h.rise+'%'],['Starting reserve target',h.reserve+' months'],['First goal',rs(p.target)+' in '+p.years+' years'],['Second goal',rs(second.target)+' in '+second.years+' years'],['Monthly split',rs(first)+' / '+rs(p.sip-first)],['Linked deposit',fd?'Yes':'No']])+
      note('Retirement deposits rise with pay and stop at retirement. Goals remain invested through their deadlines. Each account is separate. A missed working bill counts even if later cash recovers. The additional home loan is a stream of bills. Home value and sale proceeds are excluded.')+
      note('Retirement savings use 60% equity and 40% gilt before retirement, then 40% equity and 60% gilt. Goal weights and defensive assets follow My goal. All paths use matched years from '+(p.history==='full'?'2008':'2011')+'–2025 and the plan fee. Locked cash reserves stay outside the retirement pot. The end age is an assumption.')+links());
    const records=[['Life events','Nominal INR before tax'],['Seed',Lab.seed],['Continuation seed',Income.seed],['Count',a.n],
      ...pairs(c),...pairs(p).map(([k,v])=>['Plan '+k,v]),...Household.inputRows(h).map(([k,v])=>['Household '+k,v]),...pairs(second).map(([k,v])=>['Second '+k,v]),
      ['First SIP',first],['Linked deposit',!!fd],['Newly funded',gained],['Newly unfunded',lost]];
    for(const [name,s] of [['Original',a],['Changed',b]]){
      records.push([name],...Object.entries(s).filter(([,v])=>typeof v==='number'||v===null),
        ['Working months'],Object.keys(s.ledger.rows[0]),...s.ledger.rows.map(Object.values),
        ['Retired months'],Object.keys(s.later[0]),...s.later.map(Object.values));
    }
    exportRows=records;
    householdStory={a,b,gained,lost};
    return outcome+'<section id="lifeGuide" class="localGuide"></section>'+bars+linked;
  }


  function frontierChart(z,selected){
    const points=z.points;
    const xs=points.map(v=>v.vol),ys=points.map(v=>v.annual);
    const xmin=Math.floor(Math.min(...xs)),xmax=Math.ceil(Math.max(...xs))+1;
    const ymin=Math.floor(Math.min(...ys)),ymax=Math.ceil(Math.max(...ys))+1;
    const x=v=>45+612*(v.vol-xmin)/(xmax-xmin),y=v=>205-185*(v.annual-ymin)/(ymax-ymin);
    const guides=[0,.25,.5,.75,1].map(t=>'<path d="M45 '+(205-185*t)+'h612" stroke="var(--line)"/>'+
      '<text x="40" y="'+(209-185*t)+'" text-anchor="end">'+f(ymin+t*(ymax-ymin),1)+'</text>'+
      '<text x="'+(45+612*t)+'" y="226" text-anchor="middle">'+f(xmin+t*(xmax-xmin),1)+'</text>').join('');
    const dots=points.map(v=>'<circle cx="'+x(v)+'" cy="'+y(v)+'" r="3.4" fill="var(--sub)" opacity=".52"/>').join('');
    const line=z.frontier.map(v=>x(v)+','+y(v)).join(' ');
    return '<div class="eyebrow">Annualised mean return (%)</div><svg class="frontierPlot" viewBox="0 0 690 234" role="img" aria-label="Return versus volatility, with the selected method marked and efficient mixes connected">'+guides+dots+
      '<polyline fill="none" stroke="var(--accent)" stroke-width="3" points="'+line+'"/>'+
      '<circle cx="'+x(selected)+'" cy="'+y(selected)+'" r="7" stroke="var(--surface)" stroke-width="2" fill="var(--gold)"/></svg>'+
      '<div class="eyebrow caseAxis">Annualised volatility (%)</div>';
  }
  function allocations(c){
    const p=read(),key=JSON.stringify([p,c.maxEq,c.maxGold,c.minGilt]);
    if(key!==allocationKey){allocationResult=Allocation.compare(data,p,c);allocationKey=key;}
    const z=allocationResult,pick=z.methods[c.method],trades=Allocation.rebalance(c,pick.w);
    const labels=['Method','Equity / Gold / Gilt','Volatility','CVaR','Goal met','With taper'];
    const rows=z.methods.map(v=>[v.name,mix(v.w),f(v.vol)+'%',f(v.cvar)+'%',pct(v.level.share),pct(v.glide.share)]);
    const weighting=pick.w.map((w,i)=>'<i style="width:'+100*w+'%;background:var('+['--accent','--gold','--sub'][i]+')"></i>').join('');
    const select=section('Which mix fits the objective?',z.points.length+' feasible mixes · '+z.frontier.length+' on the efficient frontier · '+pick.name+' selected.',
      '<div class="mixStrip">'+weighting+'</div>'+cards(pick.w.map((v,i)=>[classes[i],f(100*v,0)+'%']))+
      table(labels,rows)+note('Weights are percentages. Training risk uses monthly returns from 2008–2017. CVaR is the mean loss in the worst 5% of months. The last two columns replay all 18 years in 4,000 paired simulations for your goal. The taper moves equity above 20% towards 20% over the last five years, adding the difference to gilt.')+
      '<p class="muted">Your target is '+rs(p.target*Lab.scale(p,p.years))+' after '+p.years+' years. With the selected mix, the median ending balance is '+rs(pick.level.median)+' and the lower tenth is '+rs(pick.level.low)+'.</p>'+
      note('Uses your goal amount, timing, contributions, fee, shocks and block length. This comparison replaces the original allocation, defensive holding and history selection. All mixes rebalance monthly before tax. Rankings on a small historical sample cannot establish the best future portfolio.'));
    const frontier=section('How much risk went with each return?', 'Each dot represents one mix from 2008–2017. The line connects mixes with no higher-return alternative at equal or lower volatility. The highlighted point is '+pick.name+'.',
      frontierChart(z,pick)+
      detail('Efficient mixes',table(['Equity / Gold / Gilt','Mean return','Volatility','Training goal share'],z.frontier.map(v=>[mix(v.w),f(v.annual)+'%',f(v.vol)+'%',pct(v.share)])))+
      detail('How the five methods were selected',note('Minimum variance minimises volatility. Risk parity minimises squared deviations from equal variance contributions. Max diversification compares weighted standalone volatility with portfolio volatility. Minimum CVaR minimises the worst-tail average. Goal coverage maximises success on 4,000 draws from 2008–2017. Ties favour lower volatility.')+
        table(['Method','Risk contributions (%)','Diversification','Training goal share'],z.methods.map(v=>[v.name,mix(v.contributions),f(v.diversification),pct(v.share)])))+
      detail('Later market check · 2018–2025',table(['Method','Earlier mean','Later mean','Later volatility','Later CVaR'],z.methods.map(v=>[v.name,f(v.annual)+'%',f(v.later.annual)+'%',f(v.later.vol)+'%',f(v.later.cvar)+'%']))+note('The weights stay fixed for this check. Mean and volatility are annualised. CVaR is monthly. No goals or deposits enter the historical figures.')));
    const rebalance=section('Can new cash reduce taxable sales?', 'One illustrative move towards '+pick.name+'. Allocate '+rs(c.contribution)+' of new cash to shortfalls, then compare three ways to sell existing holdings.',
      table(['Policy','Sold','Gain','Tax','Distance¹'],trades.map(v=>[v.name,rs(v.sold),rs(v.gain),rs(v.levy),pct(v.distance)]))+
      table(['After the trade',...classes],trades.map(v=>[v.name,...v.final.map(rs)]))+
      note('¹ Half the sum of absolute weight differences from the target. Zero means the mix matches. The budget option scales all remaining trades together. A binding budget can leave weights outside the target limits.')+
      note('Tax is an illustrative '+c.levy+'% of positive gains attributed to sales. Assume tax paid separately. Dates, lot order, exemptions, offsets, fees and transaction levies are excluded. No tax cost is applied to the goal paths.')+
      '<button type="button" class="text" data-view="costs">Check a dated sale in Prices & tax ↗</button>');
    exportRows=[['Allocation comparison','Weights as fractions','Risk in percentage points'],...pairs(c),...pairs(p).map(([k,v])=>['Plan '+k,v]),
      ['Selected method',pick.name],['Seed',Lab.seed],['Paths',z.n],
      ['Method',...classes,'Earlier mean','Earlier volatility','Earlier CVaR','Training share','Later mean','Later volatility','Later CVaR','Full share','Taper share','Median','Lower tenth'],
      ...z.methods.map(v=>[v.name,...v.w,v.annual,v.vol,v.cvar,v.share,v.later.annual,v.later.vol,v.later.cvar,v.level.share,v.glide.share,v.level.median,v.level.low]),
      ['Policy','Sold','Gain','Tax','Distance','Equity INR','Gold INR','Gilt INR'],...trades.map(v=>[v.name,v.sold,v.gain,v.levy,v.distance,...v.final]),
      ['All mixes',...classes,'Mean','Volatility','CVaR','Training share','Parity error','Diversification','Frontier'],
      ...z.points.map(v=>['Mix',...v.w,v.annual,v.vol,v.cvar,v.share,v.parity,v.diversification,z.frontier.includes(v)])];
    return select+frontier+rebalance;
  }
  function stability(){
    const v=globalThis.GOAL_VALIDATION;
    if(!v?.stability||v.equityHash!==data.sha256||v.giltHash!==data.gilt.hash)throw Error('Rebuild the matching stability report.');
    const {rows,summary}=v.stability,{models,empirical,transition}=v.alternatives;
    const keys=Object.keys(metricNames),stats=summary.find(s=>s.n===4000).stats;
    const spread=(k,x)=>x===null?'—':k==='wealth'?short(x):k==='miss'?x+' mo':f(100*x)+' pp';
    const value=(k,x)=>x===null?'—':k==='wealth'?short(x):k==='miss'?x:f(100*x,2)+'%';
    const flags=keys.filter(k=>stats[k].flagged).map(k=>metricNames[k]).join(' and ');
    const intro=section('How much does the answer move?', 'The range from lowest to highest across eight runs at each path count. Smaller ranges indicate less variation from sampling.',
      table(['Paths',...Object.values(metricNames)],summary.map(s=>[number.format(s.n),...keys.map(k=>spread(k,s.stats[k].spread))]))+
      (flags?'<p class="caseWarning">Sensitive at 4,000 paths · '+flags+'. Check the range before relying on a single run.</p>':'')+
      note('The warning thresholds are 2 percentage points for success shares, 5% of mean median wealth and 3 months for the first unpaid bill. The timing measure is the median among paths missing a retirement bill.')+
      '<label class="field">Inspect a result<select id="stableMetric">'+keys.map(k=>'<option value="'+k+'" '+(k==='coverage'?'selected':'')+'>'+metricNames[k]+'</option>').join('')+'</select></label><div id="stabilityDetail"></div>'+
      detail('Which examples are repeated?',note('Family uses the original 70/30 split and stops contributions at each deadline. By age uses its default savings mix through age 60. Manual retirement starts with ₹1 crore and a ₹50,000 monthly bill at 60 and runs to 90. This report always uses those examples, independently of edits to the planners. Each larger run extends the smaller run with the same seed. More draws cannot add historical information.')));
    const scenarios=section('What if markets behave differently?', 'Here the age example invests ₹9,000 in equity, ₹2,000 in gold and ₹4,000 in gilt each month to start. Retirement is a separate manual example.',
      table(['Sampler','Lower tenth','Median at 60','Upper tenth','Retirement covered','First miss¹'],models.map(m=>[modelNames[m.kind],short(m.low),short(m.median),short(m.high),pct(m.coverage),m.miss??'—']))+
      note('¹ Median month among paths with an unpaid bill. The two alternatives are sensitivity checks. All main planners retain their original two-year default.')+
      detail('How the paths differ',note('Blocks preserve actual consecutive years. The regime sampler separates high and low equity volatility years and estimates transitions. The estimated chance of a high-volatility year is '+pct(transition[0])+' after a low year and '+pct(transition[1])+' after a high year.')+
      note('The tail stress keeps the sampled years and scales all three assets’ deviations from their own mean monthly log return together. A 10% chance of a larger multiplier creates more extreme moves. This is a stress assumption.')+
      table(['Monthly data','Equity mean','Equity SD','Excess kurtosis','Gold corr.','Gilt corr.'],[empirical,...models].map(m=>[modelNames[m.kind]||'Source history',f(m.mean)+'%',f(m.sd)+'%',f(m.excess),f(m.gold),f(m.gilt)]))+
      note('The historical sample is 2008–2025. Simulated moments count every month in the 35-year savings paths. Both correlations are with equity.')));
    exportRows=[['Default examples','Shares as fractions','Wealth INR','Miss month among failures'],Object.keys(rows[0]),...rows.map(Object.values),
      ['Paths','Metric','Low','High','Spread','Largest change versus 8000','Warning'],
      ...summary.flatMap(s=>keys.map(k=>[s.n,k,...Object.values(s.stats[k])])),
      ['Alternative sampler examples'],Object.keys(models[0]),...models.map(Object.values),['Source moments'],...pairs(empirical),['Transition to high',...transition]];
    return intro+scenarios;
  }
  function stableDetail(){
    const key=$('stableMetric').value,{rows,summary}=globalThis.GOAL_VALIDATION.stability;
    const format=x=>x===null?'—':key==='wealth'?rs(x):key==='miss'?String(x):f(x*100,2)+'%';
    const changes=x=>key==='wealth'?rs(x):key==='miss'?x+' mo':f(x*100,2)+' pp';
    const groups=summary.map(s=>s.stats[key]);
    const all=rows.map(x=>x[key]).filter(x=>x!==null);
    const min=Math.min(...all),span=Math.max(...all)-min;
    const marks=summary.map(s=>{
      const values=rows.filter(r=>r.n===s.n);
      return '<div class="stabilityRow"><span>'+number.format(s.n)+'</span><div>'+values.map((r,i)=>r[key]===null?'':'<i title="Seed '+(key==='wealth'||key==='joint'?r.seed:r.retireSeed)+' · '+format(r[key])+'" style="left:'+(span?100*(r[key]-min)/span:50)+'%;top:'+(i%4)*6+'px"></i>').join('')+'</div></div>';
    }).join('');
    $('stabilityDetail').innerHTML='<div class="stabilityDots">'+marks+'</div>'+
      '<div class="between schemeAxis"><span>'+format(min)+'</span><span>'+format(min+span)+'</span></div>'+
      table(['Paths','Lowest','Highest','Max change vs 8,000'],groups.map((s,i)=>[number.format(summary[i].n),format(s.low),format(s.high),changes(s.change)]))+
      note('One dot per run. The final column compares matching seeds with their 8,000-path result. That larger run is also an estimate.');
  }

  function update(){
    clearTimeout(delay);
    if(view!=='scenarios')return;
    const panel=$('caseOutput');
    $('scenarioExport').disabled=true;exportRows=null;
    try{
      const c=inputs();
      panel.innerHTML=tab==='life'?life(c):tab==='allocation'?allocations(c):stability();
      if(tab==='life')ReviewGuide.mount($('lifeGuide'),'life',householdStory);
      if(tab==='stability'){$('stableMetric').oninput=stableDetail;stableDetail();}
      else{
        panel.insertAdjacentHTML('afterbegin','<button class="text caseJump" type="button" id="caseBack">Edit assumptions ↑</button>');
        $('caseBack').onclick=()=>$('caseForm').scrollIntoView();
      }
      $('scenarioExport').disabled=false;
    }catch(e){
      const error=document.createElement('p');
      error.className='productError';error.setAttribute('role','alert');error.textContent=e.message;
      panel.replaceChildren(error);
      panel.insertAdjacentHTML('beforeend',links());
      if(e instanceof TypeError||e instanceof ReferenceError)throw e;
    }
  }
  function open(next=tab){
    clearTimeout(delay);
    tab=next;
    const host=$('caseForm');
    for(const btn of $('scenarioTabs').children){
      btn.setAttribute('aria-pressed',btn.dataset.case===tab);
      btn.onclick=()=>open(btn.dataset.case);
    }
    $('caseIntro').textContent=introductions[tab];
    $('caseLayout').classList.toggle('wideCase',tab==='stability');
    $('caseJump').hidden=$('scenarioReset').hidden=host.hidden=tab==='stability';
    $('caseJump').onclick=()=>$('caseOutput').scrollIntoView();
    if(!saved[tab]){
      const wrapper=document.createElement('div');
      wrapper.innerHTML=controls();
      saved[tab]=wrapper;
    }
    host.replaceChildren(saved[tab]);
    active=host;
    host.oninput=()=>{
      clearTimeout(delay);$('scenarioExport').disabled=true;exportRows=null;
      $('lifeGuide')?.replaceChildren();
      delay=setTimeout(update,250);
    };
    host.onsubmit=e=>{e.preventDefault();update();};
    $('scenarioReset').onclick=()=>{host.reset();update();};
    $('scenarioExport').onclick=()=>{if(exportRows)saveCSV(exportRows,'lakshya-'+tab+'.csv');};
    update();
  }
  return {open};
})();