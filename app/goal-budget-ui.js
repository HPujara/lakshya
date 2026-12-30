'use strict';
function initGoalBudget(){
  const root=$('manyGoals'),list=$('manyList'),events=$('manyEvents'),save=$('manyExport'),status=$('manyStatus');
  const money=v=>'₹'+v.toLocaleString('en-IN',{maximumFractionDigits:2});
  const safe=s=>s.replaceAll('&','&amp;');
  const start=()=>$('budget-start').value||Household.defaults.start;
  const field=(label,k,type)=>'<label>'+label+'<input class="entry" data-field="'+k+'" type="'+type+'" '+
    (type==='number'?'min="0" step="1"':type==='text'?'maxlength="40"':'')+' required></label>';
  function append(item,change=false){
    const row=document.createElement('div');
    const parent=change?events:list;
    row.className=change?'manyChange':'manyGoal';
    row.innerHTML=(change?
      '<label>Cash change<select data-field="kind"><option value="expense">One-off expense</option><option value="bonus">Bonus</option><option value="pay">New monthly salary</option></select></label>'+
      field('Month','date','month')+field('Amount (₹)','amount','number'):
      field('Goal name','name','text')+field('Deadline','due','month')+field('Target (₹)','target','number')+field('Already saved (₹)','saved','number'))+
      '<button class="text" type="button">Remove</button>';
    for(const el of row.querySelectorAll('[data-field]'))el.value=item[el.dataset.field];
    row.querySelector('button').onclick=()=>{
      const next=row.nextElementSibling||row.previousElementSibling;
      if(row.hasAttribute('data-tax'))$('manyTaxNote').textContent='Copied tax expense removed.';
      row.remove();draw();(next?.querySelector('input')||$('manyChange')).focus({preventScroll:true});
    };
    parent.append(row);
    return row;
  }
  function read(parent){
    return [...parent.children].map(row=>Object.fromEntries([...row.querySelectorAll('[data-field]')].map(el=>
      [el.dataset.field,el.type==='number'?el.valueAsNumber:el.value])));
  }
  function reset(){
    const z=GoalBudget.example(start());
    $('manyEquity').value=60;$('manyFee').value=0.5;
    $('adaptiveTax').value=0;$('adaptiveBand').value=5;
    $('manyCap').value=z.cap;$('manyRate').value=z.rate;
    list.replaceChildren();events.replaceChildren();
    $('manyTaxNote').textContent='Optional. Review the tax worksheet first. A positive estimate becomes a one-time March 2027 expense, rounded up to rupees. Exclude any tax already budgeted. The gain reserve below is separate.';
    for(const g of z.goals)append(g);
    draw();
  }
  function render(z,c){
    const a=z.priority,b=z.shared,n=a.goals.length;
    const names=['Deadline order','Proportional'];
    const summary=[a,b].map((s,i)=>'<section><div class="eyebrow">'+names[i]+'</div><strong>'+s.met+' of '+n+' funded</strong>'+
      '<div class="between"><span>Combined shortfall</span><b>'+money(s.shortfall)+'</b></div>'+
      '<div class="between"><span>Cash left at the end</span><b>'+money(s.cash)+'</b></div>'+
      '<div class="between"><span>First month above limit</span><b>'+(s.firstCap||'None')+'</b></div>'+
      '<div class="between"><span>First cash constraint</span><b>'+(s.firstCut||'None')+'</b></div>'+
      '<div class="between"><span>First unpaid bill</span><b>'+(s.firstGap||'None')+'</b></div>'+
      '<div class="between"><span>Final EMI arrears</span><b>'+money(s.arrears)+'</b></div></section>').join('');
    const bars=a.goals.map((g,i)=>{
      const other=b.goals[i];
      return '<div class="goalCoverage"><b>'+safe(g.name)+' · '+g.due+'</b>'+
        [g,other].map((item,j)=>{
          const pct=100*item.withdrawn/item.target;
          return '<div><span>'+names[j]+'</span><div><i style="width:'+pct+'%"></i></div><strong>'+
            (item.gap>=.005&&pct>99.9?'&gt;99.9':pct.toFixed(1))+'%</strong></div>';
        }).join('')+'</div>';
    }).join('');
    const gaps=a.goals.map((g,i)=>[safe(g.name),g.due,money(g.target),money(g.withdrawn),money(g.gap),money(b.goals[i].withdrawn),money(b.goals[i].gap)]);
    const winner=a.met===b.met?'Both approaches fund '+a.met+' of '+n+' goals.':(a.met>b.met?names[0]:names[1])+' funds '+Math.abs(a.met-b.met)+' more '+(Math.abs(a.met-b.met)===1?'goal.':'goals.');
    status.textContent=winner+' Fixed '+c.rate+'% annual return · Before tax · '+a.rows.length+' months.';
    const warnings=[a,b].some(s=>s.firstGap)?'<p class="manyWarning">At least one household bill was not fully paid. Review the affected months before relying on the goal results.</p>':'';
    $('manyResults').innerHTML='<div class="refColumns manySummary">'+summary+'</div>'+warnings+
      '<h3>Share funded at each deadline</h3><div class="goalCoverageGrid">'+bars+'</div>'+
      '<p>Cash left at the end includes reserves and any money above the monthly limit. A plan can have cash left after missing a deadline.</p>'+
      '<h3>Payments at each deadline</h3>'+table(['Goal','Deadline','Target','Order paid','Order gap','Proportional paid','Proportional gap'],gaps)+
      '<p>Shortfalls add nominal amounts from different dates. A goal counts as funded when the amount available at its deadline covers the target to the nearest paise.</p>'+
      '<div class="between"><h3>Inspect a month</h3><label>Approach<select id="manyMethod"><option value="priority">Deadline order</option><option value="shared">Proportional</option></select></label></div>'+
      '<label>Budget month<select id="manyMonth">'+a.rows.map((r,i)=>'<option value="'+i+'">'+r.date+(r.withdrawals?' · Goal payment':'')+'</option>').join('')+'</select></label>'+
      '<div id="manyMonthResult" aria-live="polite"></div>';
    const method=$('manyMethod'),month=$('manyMonth');
    function inspect(){
      const s=z[method.value],r=s.rows[+month.value];
      $('manyMonthResult').innerHTML='<p>Pay '+money(r.salary)+' · Bonus '+money(r.bonus)+' · Deposit receipts '+money(r.transfer)+' · Living costs '+money(r.living)+' · Loan payments '+money(r.paidEMI+r.catchUp)+' · Reserve '+money(r.floor)+'</p>'+
        '<p>Required '+money(r.need)+' · Above limit '+money(r.capped)+' · Restricted by cash '+money(r.limited)+' · Deposited '+money(r.one)+' · Closing cash '+money(r.cash)+' · Unpaid bills '+money(r.gap)+'</p>'+
        table(['Goal','Requested','Deposited','Paid at deadline','Remaining'],s.goals.map((g,j)=>[safe(g.name),money(r.requests[j]),money(r.deposits[j]),g.due===r.date?money(g.withdrawn):'—',money(r.balances[j])]));
      for(const el of root.querySelectorAll('.scroll')){
        el.tabIndex=0;el.setAttribute('role','region');el.setAttribute('aria-label','Goal amounts. Scroll for all columns.');
      }
    }
    method.onchange=month.onchange=inspect;inspect();
  }
  function prepareAdaptive(results){
    const button=$('adaptiveRun'),save=$('adaptiveSave'),output=$('adaptiveOut'),guide=$('adaptiveGuide');
    button.disabled=!results;save.disabled=true;save.onclick=null;output.replaceChildren();guide.hidden=true;guide.replaceChildren();
    button.onclick=()=>{
      try{
        const z=AdaptiveGoals.simulate(data,results.shared,...['manyEquity','manyFee','adaptiveTax','adaptiveBand'].map(id=>$(id).valueAsNumber));
        const share=v=>(100*v/z.count).toFixed(1)+'%';
        output.innerHTML='<p class="riskNote">All three methods invested the same monthly amounts. '+
          (z.firstGap?'A household bill first fell short in '+z.firstGap+'.':'All planned household bills fit.')+'</p>'+
          table(['Method','All goals','Goals and bills','Mean shortfall','Mean reserve','Paths gained','Paths lost'],z.policies.map(s=>
            [s.name,share(s.hits),share(s.joint),money(s.meanGap),money(s.held),s.won,s.lost]))+
          '<p>Gains and losses count paths switching between success and failure relative to fixed proportional deposits. The glide strategy reset existing balances an average of '+z.policies[2].trades.toFixed(1)+' times across all goals per path.</p>'+
          '<details><summary>Per-goal outcomes</summary>'+table(['Goal','Method','Funded','Mean contributions','Mean shortfall'],
            z.policies.flatMap(s=>s.goals.map(g=>[safe(g.name),s.name,share(g.hits),money(g.paid),money(g.gap)])))+'</details>';
        for(const el of output.querySelectorAll('.scroll'))el.tabIndex=0;
        ReviewGuide.mount(guide,'adaptive',z,0);
        save.disabled=false;save.onclick=()=>saveCSV(z.csv,'lakshya-adaptive-goals.csv');
      }catch(e){
        output.textContent=e.message;
        if(e instanceof TypeError||e instanceof ReferenceError)throw e;
      }
    };
  }
  function marketTest(results){
    prepareAdaptive(results);
    const button=$('manySimulate'),saveMarket=$('manyRiskSave'),output=$('manyRiskResults');
    output.replaceChildren();button.disabled=!results;
    saveMarket.disabled=true;saveMarket.onclick=null;
    button.onclick=()=>{
      try{
        const r=GoalMarkets.simulate(data,results,$('manyEquity').valueAsNumber,$('manyFee').valueAsNumber);
        const labels=['Deadline order','Proportional'];
        const hits=v=>v.toLocaleString('en-IN')+' ('+(100*v/r.n).toFixed(1)+'%)';
        const {pairs}=r;
        output.innerHTML='<p class="riskNote">'+hits(pairs.both)+' met all goals under both schedules. '+pairs.priority+' did so only in deadline order, '+pairs.shared+' only with proportional deposits and '+pairs.neither+' with neither.</p>'+
          table(['Funding schedule','All goals met','Goals and bills met','Mean shortfall'],r.plans.map((p,i)=>
            [labels[i],hits(p.hits),hits(p.joint),money(p.meanGap)]))+
          '<h3>At each deadline</h3>'+table(['Goal','Method','Met','10th percentile','Median','90th percentile'],
            r.plans[0].goals.flatMap((_,j)=>r.plans.map((p,i)=>{
              const g=p.goals[j];return [safe(g.name),labels[i],hits(g.hits),money(g.p10),money(g.median),money(g.p90)];
            })))+
          '<p>Each comparison uses the same 4,000 sequences of two-year blocks from the 2008–25 Nifty 50 and SBI Gilt Fund history. Deposits stay fixed at the affordable amounts above, even if markets change. Each month restores target weights, applies the return and extra cost, then adds the deposit. Percentiles show balances before goal payments. Mean shortfalls include successful paths with zero gap. These are sampled outcomes before tax.</p>';
        for(const table of output.querySelectorAll('.scroll'))table.tabIndex=0;
        saveMarket.disabled=false;
        saveMarket.onclick=()=>saveCSV(r.csv,'lakshya-goal-paths.csv');
      }catch(e){
        output.textContent=e.message;
        if(e instanceof TypeError||e instanceof ReferenceError)throw e;
      }
    };
  }
  function draw(){
    marketTest(null);
    save.disabled=true;save.onclick=null;
    $('manyResults').replaceChildren();
    $('manyAdd').disabled=list.childElementCount>=10;
    $('manyChange').disabled=events.childElementCount>=24;
    for(const [i,btn] of [...list.querySelectorAll('button')].entries()){
      btn.disabled=list.childElementCount===1;btn.setAttribute('aria-label','Remove goal '+(i+1));
    }
    for(const [i,btn] of [...events.querySelectorAll('button')].entries())btn.setAttribute('aria-label','Remove cash change '+(i+1));
    $('manyBudget').textContent='';
    try{
      const h=budgetInputs(),linked=$('linkFD').checked,c={cap:$('manyCap').valueAsNumber,rate:$('manyRate').valueAsNumber,
        goals:read(list),events:read(events)};
      const z=GoalBudget.compare(h,c,linked?currentDeposit():null);
      $('manyBudget').textContent='From '+h.start+' · Pay '+money(h.pay)+' · '+h.reserve+' months of reserves'+(linked?' · Deposit linked':'');
      render(z,c);marketTest(z);save.disabled=false;
      save.onclick=()=>saveCSV(GoalBudget.csv(h,c,z,linked),'lakshya-family-'+h.start+'.csv');
    }catch(e){
      if(e instanceof TypeError||e instanceof ReferenceError)throw e;
      status.textContent=e.message;
    }
  }
  $('manyAdd').onclick=()=>{
    const used=new Set(read(list).map(g=>g.name.trim().toLowerCase()));
    let n=list.childElementCount+1;
    while(used.has('goal '+n))n++;
    const row=append({name:'Goal '+n,due:GoalBudget.date(start(),35),target:100000,saved:0});
    draw();row.querySelector('input').select();
  };
  $('manyTaxApply').onclick=()=>{
    const note=$('manyTaxNote'),value=$('yearSheet').dataset.change;
    if(!value){note.textContent='Open Prices & tax → Combine holdings and check the calculation first.';return;}
    const date='2027-03';
    if(date<start()||!read(list).some(g=>g.due>=date)){
      note.textContent='March 2027 must be within the household plan to include this estimate.';return;
    }
    const existing=events.querySelector('[data-tax]');
    if(!existing&&events.childElementCount>=24){note.textContent='Remove a cash change first.';return;}
    const amount=Math.ceil(+value);
    if(!(amount>0)){note.textContent='There is no positive incremental tax to reserve.';return;}
    if(existing)existing.remove();
    const row=append({kind:'expense',date,amount},true);
    row.dataset.tax='true';
    row.querySelector('select').disabled=true;
    row.querySelectorAll('input').forEach(el=>el.readOnly=true);
    const tag=document.createElement('span');tag.className='footnote';tag.textContent='Tax worksheet · copied';
    row.append(tag);
    note.textContent='Included '+money(amount)+' as a March 2027 expense. Copy again to update it.';
    draw();
  };
  $('manyChange').onclick=()=>{
    const row=append({kind:'expense',date:start(),amount:0},true);
    draw();row.querySelector('select').focus();
  };
  $('manyReset').onclick=reset;
  $('manyEdit').onclick=()=>{$('cashInputs').open=true;$('budget-pay').focus();$('cashInputs').scrollIntoView();};
  $('manyJump').onclick=()=>{$('manyHeading').focus({preventScroll:true});root.scrollIntoView();};
  root.addEventListener('input',e=>{if(!e.target.closest('#manyResults,#adaptiveGuide'))draw();});
  $('familyForm').addEventListener('input',()=>{if(!root.hidden)draw();});
  reset();
  return {reset,draw};
}
