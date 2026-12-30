'use strict';
const replayTiming={age:'last',stress:'last'};
let replayRows=[], inspectedStart='';
function moneyChange(x){
  return (Math.round(x)===0?'':x<0?'−':'+')+short(Math.abs(x));
}
function episodePanel(){
  const byAge=view==='age',config=byAge?ageConfig:p;
  const n=byAge?config.end-config.age:config.years;
  const options=n===1?['last']:n===2?['first','last']:['first','middle','last'];
  const timing=options.includes(replayTiming[view])?replayTiming[view]:'last';
  const result=LakshyaReplay.episodes(data,config,byAge?ageDraws:draws,byAge,timing);
  const b=result.baseline;
  const legend=options.map(key=>'<button data-action="timing-'+key+'" aria-pressed="'+(key===timing)+'">'+
    ({first:'First',middle:'Middle',last:'Last'})[key]+'</button>').join('');
  const context=byAge?'Age '+(config.age+result.planYear-1)+' to '+(config.age+result.planYear):'Year '+result.planYear+' of '+n;
  const cards=result.cases.map(c=>{
    const points=c.levels.map((v,i)=>(4+16*i)+','+(5+(130-v)*.8)).join(' ');
    const sign=c.equityPct>0?'+':'';
    const equityReturn=sign+c.equityPct.toFixed(1)+'%';
    return '<div class="episode"><div class="between"><b>'+c.year+'</b><span>'+equityReturn+'</span></div>'+
      '<svg viewBox="0 0 200 84" aria-hidden="true"><path d="M4 29H196" fill="none" stroke="var(--sub)" stroke-dasharray="3 4"/>'+
      '<polyline points="'+points+'" fill="none" stroke="var(--accent)" stroke-width="2.5"/>'+
      '<circle cx="196" cy="'+(5+(130-c.levels[12])*.8)+'" r="3" fill="var(--accent)"/></svg>'+
      '<span>Median at '+(byAge?config.end:'deadline')+'</span><strong title="'+rs(c.median)+'">'+short(c.median)+'</strong>'+
      '<small>'+moneyChange(c.delta)+' vs baseline</small>'+
      (byAge?'<small>10th percentile '+short(c.low)+'</small>':'<small>'+pct(c.met)+' meet the goal</small>')+
      (config.expense?'<small>'+pct(c.expenseMiss)+' miss expense</small>':'')+'</div>';
  }).join('');
  return '<div id="episodePanel"><div class="eyebrow">Historical stress test</div>'+
    header('When would a difficult year hurt most?', 'Replace one simulated year with its actual monthly returns. All other years use the same market paths. Try moving the sequence to see how timing affects your balance.')+
    '<div class="between episodeControl"><b>'+context+'</b>'+(n===1?'':'<div class="segment">'+legend+'</div>')+'</div>'+
    '<div class="episodeGrid">'+cards+'</div>'+
    '<p class="muted">Without a replacement, the median is <b>'+rs(b.median)+'</b>'+(byAge?'':', with '+pct(b.met)+' of paths meeting the goal')+'. All amounts are future rupees before tax.</p>'+
    '<p class="footnote">The small charts show the Nifty 50 total return from the previous December through each month of the named year. The dashed line marks the starting level. The percentages above the charts are full-year equity returns. A midyear fall can recover by December.</p>'+
    '<details><summary>What stays the same?</summary><p class="muted">'+
    (byAge?'The current mix uses simultaneous equity, gold and gilt returns. PPF and fixed rates stay as entered. The pinned mix is excluded.':
    config.defensive==='gilt'?'The gilt fund and equity use the same market year.':'The fixed portion keeps its assumed rate. Equity uses the selected market year.')+
    ' Both the baseline and the replays retain pauses, expenses and inflation. They remove synthetic crashes and flat years. The replacement can come from outside the selected sampling period. Each case is a hypothetical test with one forced year.</p>'+
    table(['Year','10th','Median','90th'],[['Baseline',short(b.low),short(b.median),short(b.high)],...result.cases.map(c=>[c.year,short(c.low),short(c.median),short(c.high)])])+
    '</details></div>';
}
function episodeCSV(){
  const byAge=view==='age',config=byAge?ageConfig:p;
  const timing=$('episodePanel').querySelector('[aria-pressed=true]')?.dataset.action.slice(7)||'last';
  const report=LakshyaReplay.episodes(data,config,byAge?ageDraws:draws,byAge,timing);
  const row=(name,x)=>[name,x.low,x.median,x.high,x.expenseMiss,...(byAge?[]:[x.met])];
  return [['Historical replacement before tax','Synthetic crash and flat years excluded'],['Replacement plan year',report.planYear],
    ['Market year','10th INR','Median INR','90th INR','Expense missed share',...(byAge?[]:['Met share'])],
    row('Baseline',report.baseline),...report.cases.map(c=>row(c.year,c))];
}
function windowSummary(row){
  return '<div class="between"><b>'+row.start+' → '+row.end+'</b><b>'+rs(row.amount)+'</b></div>'+
    '<p>'+ (row.missed?'Expense missed':row.hit?'Goal funded':'Goal short')+
    ' · Peak-to-trough fall '+pct(row.drawdown)+' · Required monthly start '+rs(row.required)+'</p>';
}
function monthlyPanel(){
  replayRows=LakshyaReplay.windows(data,p);
  const n=replayRows.length;
  if(!n)return box(header('Monthly start dates','No complete historical window fits your selected horizon and sample. Try a shorter plan or a longer market history.'));
  const sorted=replayRows.slice().sort((a,b)=>a.amount-b.amount);
  const worst=sorted[0], best=sorted[n-1];
  const index=Math.max(0,replayRows.indexOf(replayRows.find(v=>v.start===inspectedStart)||worst));
  const hits=replayRows.filter(v=>v.hit).length;
  const max=Math.max(1,r.target,best.amount);
  const step=720/n;
  const bars=replayRows.map((x,i)=>{
    const h=130*x.amount/max;
    return '<rect x="'+(step*i)+'" y="'+(134-h)+'" width="'+(step*.94)+'" height="'+h+'" fill="var(--'+(x.hit?'accent':'gold')+')"><title>'+x.start+' · '+rs(x.amount)+'</title></rect>';
  }).join('');
  const y=134-130*r.target/max;
  return box('<div id="windowPanel"><div class="eyebrow">Observed sequences</div>'+
    header('What if you started a month later?',hits+' of '+n+' overlapping starting months funded the goal. Each bar shows the final balance after '+p.years+' years. The dashed line marks the '+short(r.target)+' target.')+
    '<div class="legend"><span class="tick"><i class="line"></i>Met</span><span class="tick"><i class="line gold"></i>Short or missed expense</span></div>'+
    '<svg id="startPlot" viewBox="0 0 720 138" preserveAspectRatio="none" role="img" aria-label="Final balances by starting month. Use the slider below to inspect amounts.">'+bars+
    '<path d="M0 '+y+'H720" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="5 5"/>'+
    '<rect id="selectedMonth" x="'+step*index+'" width="'+step+'" height="138" fill="var(--ink)" opacity=".28"/></svg>'+
    '<div class="between footnote"><span>'+replayRows[0].start+'</span><span>'+replayRows[n-1].start+'</span></div>'+
    '<input type="range" min="0" max="'+(n-1)+'" value="'+index+'" id="windowIndex" aria-label="Starting month" aria-valuetext="'+replayRows[index].start+'" '+(n===1?'disabled':'')+'>'+
    '<div id="windowReading" class="note" aria-live="polite">'+windowSummary(replayRows[index])+'</div>'+
    '<div class="windowButtons">'+btn('window-low','Lowest balance · '+worst.start,'text')+btn('window-high','Highest balance · '+best.start,'text')+'</div>'+
    '<p class="footnote">Bars use consecutive months without resampling. The step-up, pause, expense, fees, inflation and taper follow your plan. Synthetic crashes and flat years are removed. Drawdown measures monthly portfolio returns before deposits. Adjacent windows share nearly all their data.</p>'+
    btn('windows-export','Export all starting months','sub')+'</div>');
}
function inspectMonth(i){
  const row=replayRows[i];
  inspectedStart=row.start;
  $('windowIndex').value=String(i);
  $('windowIndex').setAttribute('aria-valuetext',row.start);
  $('selectedMonth').setAttribute('x',String(720*i/replayRows.length));
  $('windowReading').innerHTML=windowSummary(row);
}
document.addEventListener('input',e=>{
  if(e.target.id==='windowIndex')inspectMonth(Number(e.target.value));
});
document.addEventListener('click',e=>{
  const plot=e.target.closest('#startPlot');
  if(plot){
    const rect=plot.getBoundingClientRect();
    inspectMonth(Math.max(0,Math.min(replayRows.length-1,Math.floor((e.clientX-rect.left)/rect.width*replayRows.length))));
  }
});
function historyAction(action){
  if(action==='risk-export'){
    const rows=data.forecasts;
    saveCSV([Object.keys(rows[0]),...rows.map(r=>Object.values(r))],'lakshya-volatility-tests.csv');
  }else if(action.startsWith('risk-model-')){
    riskIndex=Number(action.slice('risk-model-'.length));
    const old=$('riskModels'),top=old.getBoundingClientRect().top;
    old.outerHTML=riskModels();
    window.scrollBy(0,$('riskModels').getBoundingClientRect().top-top);
    $('riskModels').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }else if(action==='scores-export'){
    const rows=globalThis.GOAL_VALIDATION.benchmark.trials;
    saveCSV([Object.keys(rows[0]),...rows.map(r=>Object.values(r))],'lakshya-model-tests.csv');
  }else if(action.startsWith('mixcheck-')||action.startsWith('horizon-')){
    const [key,value]=action.split('-');
    if(key==='mixcheck')scoreMix=Number(value);else scoreYears=Number(value);
    const old=$('scorePanel'),top=old.getBoundingClientRect().top;
    old.outerHTML=scorePanel();
    window.scrollBy(0,$('scorePanel').getBoundingClientRect().top-top);
    $('scorePanel').querySelector('[data-action="'+action+'"]').focus({preventScroll:true});
  }else if(action.startsWith('timing-')){
    replayTiming[view]=action.slice(7);
    const old=$('episodePanel'),top=old.getBoundingClientRect().top;
    old.outerHTML=episodePanel();
    window.scrollBy(0,$('episodePanel').getBoundingClientRect().top-top);
    $('episodePanel').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }else if(action==='windows-export'){
    draw();
    if($('export').disabled||!replayRows.length)return;
    saveCSV([['Consecutive months before tax','Synthetic crash and flat years removed'],...Object.entries({...p,crash:0,flat:0}),
      ['Start','End','Balance INR','Met','Expense missed','Drawdown fraction','Required monthly INR'],
      ...replayRows.map(x=>[x.start,x.end,x.amount,x.hit,x.missed,x.drawdown,Number.isFinite(x.required)?x.required:'Unreachable'])],'lakshya-start-months.csv');
  }else if(action==='window-low'||action==='window-high'){
    const direction=action==='window-low'?-1:1;
    inspectMonth(replayRows.reduce((best,v,i)=>direction*(v.amount-replayRows[best].amount)>0?i:best,0));
  }else return false;
  return true;
}
function auditPanel(){
  const a=data.audit;
  if(!a)return '';
  const market=a.marketFiles;
  const inventory=market?'<details id="marketInventory"><summary>Inspect '+market.files.length+' market reference files</summary>'+
    '<p class="footnote">The build checks the original files against their recorded SHA-256 values. Rows after '+market.cutoff+' stay outside the historical replay. Earlier rows may also fall outside the window shared by all assets. GOLDBEES appears in both inventories.</p>'+
    table(['Reference','Rows','First','Last','After cutoff','SHA-256 prefix'],market.files.map(f=>
      [f.name,number.format(f.rows),f.first,f.last,number.format(f.after),f.sha256.slice(0,16)]))+
    '<p class="footnote">Market inventory '+market.fingerprint.slice(0,16)+' · A matching file establishes the version used. It cannot establish when the original figures became public.</p></details>':'';
  return box('<div id="auditPanel">'+header('From source files to monthly returns',a.first+' through '+a.last+' · '+a.months+' equity months, '+a.paired+' aligned with both gold and the gilt fund.')+
    '<p class="muted">The local database checks closing dates and returns against the browser inputs. It keeps '+a.features+' research rows with a full year of earlier equity data. Missing asset history stays empty. Each December inflation reading enters only after its release.</p>'+
    '<details><summary>Inspect '+a.files.length+' local file fingerprints</summary>'+
    table(['File','Stage','Rows','First','Last','SHA-256 prefix'],a.files.map(f=>[f.name,f.stage,number.format(f.rows),f.first,f.last,f.sha256.slice(0,16)]))+
    '<p class="footnote">File inventory '+a.fingerprint.slice(0,16)+' · All market inputs and derived files are held locally. Redistribution rights are unresolved. Raw files extend beyond the December 2025 modelling cutoff.</p>'+
    '<p class="footnote">Matching files can share an upstream source. Archive observations may include corrections. The release-date filter applies to CPI. No historical publication times are assumed for the market snapshots.</p></details>'+inventory+'</div>');
}

let scoreYears=3,scoreMix=60;
function scorePanel(){
  const report=globalThis.GOAL_VALIDATION?.benchmark;
  if(!report||globalThis.GOAL_VALIDATION.equityHash!==data.sha256||globalThis.GOAL_VALIDATION.giltHash!==data.gilt.hash)return '';
  const select=(list,field,active,label)=>'<div class="segment">'+list.map(x=>
    '<button data-action="'+field+x+'" aria-pressed="'+(x===active)+'">'+x+label+'</button>').join('')+'</div>';
  const matched=report.summary.filter(s=>s.years===scoreYears&&s.equity===scoreMix);
  const [blocks,windows]=matched;
  const trials=report.trials.filter(s=>s.years===scoreYears&&s.equity===scoreMix);
  const cases=trials.filter(x=>x.model==='Blocks');
  const low=Math.min(...trials.flatMap(x=>[x.low,x.actual]))*.98;
  const high=Math.max(...trials.flatMap(x=>[x.high,x.actual]))*1.02;
  const pos=x=>(x-low)/(high-low)*100;
  const band=(x,cls)=>'<i class="'+cls+'" style="left:'+pos(x.low)+'%;width:'+(pos(x.high)-pos(x.low))+'%"></i>';
  const plot=cases.map(x=>{
    const other=trials.find(y=>y.from===x.from&&y.model==='Windows');
    return '<div class="trialRow"><span>'+x.from+(scoreYears>1?'–'+String(x.to).slice(-2):'')+'</span><div>'+
      band(x,'blockBand')+band(other,'windowBand')+'<b style="left:'+pos(x.actual)+'%"></b></div><span>'+rs(x.actual)+'</span></div>';
  }).join('');
  const errorGap=Math.round(Math.abs(blocks.crps-windows.crps));
  const comparison=errorGap?(blocks.crps>windows.crps?'Consecutive windows':'Sampled blocks')+' had '+rs(errorGap)+' lower average distribution error.':'Average distribution error was equal to the nearest rupee.';
  return '<div id="scorePanel"><div class="eyebrow">Outcomes across five mixes</div>'+
    header('Did a wider range help?', 'Compare two ways to estimate a future balance. Each test uses at least eight earlier calendar years and skips one full year before measuring the outcome.')+
    '<div class="scoreOptions"><div>Equity share'+select([0,30,60,90,100],'mixcheck-',scoreMix,'%')+'</div><div>Horizon'+select([1,3,5],'horizon-',scoreYears,' yr')+'</div></div>'+
    '<p class="muted">'+scoreMix+'% Nifty 50 · '+(100-scoreMix)+'% SBI Gilt Fund · ₹1 lakh to start · ₹5,000 a month. These are research examples, independent of your inputs.</p>'+
    '<div class="legend"><span class="tick"><i class="blockBand"></i>Sampled blocks</span><span class="tick"><i class="windowBand"></i>Consecutive windows</span><span class="tick"><i class="trialMark"></i>Actual</span></div>'+
    plot+'<div class="trialScale"><span>'+short(low)+'</span><span>'+short(high)+'</span></div>'+
    '<p class="footnote">Each pair of bars shows two estimates of the middle 80% range. The vertical line marks the later balance shown at right. Amounts share one scale within each selection.</p>'+
    table(['Average or share','Blocks','Windows'],[
      ['Inside 80% range',...matched.map(x=>pct(x.covered))],['Range width',...matched.map(x=>rs(x.width))],
      ['Distribution error',...matched.map(x=>rs(x.crps))],['Goal probability error',...matched.map(x=>x.brier.toFixed(3))],
      ['Predicted success',...matched.map(x=>pct(x.prob))],['Actual success',...matched.map(x=>pct(x.hit))]])+
    '<div class="note"><b>'+comparison+'</b><p>'+blocks.n+' start dates, of which '+blocks.disjoint+' can be selected without overlapping outcomes. These results cannot establish which method will work best in the future.</p></div>'+
    '<details><summary>How the tests work</summary><p class="muted">The target matches a hypothetical 8% effective annual return on these cash flows. Blocks use 4,000 sequences of two-year chunks. Windows use every eligible consecutive annual start in the same training period. Deposits come at month end with monthly rebalancing. Fees beyond NAV and taxes are excluded.</p>'+
    '<p class="muted">Lower distribution error (CRPS, in rupees) rewards a distribution close to the outcome. Lower Brier score rewards accurate goal probabilities. Wide intervals may cover all outcomes without being useful. The CSV includes pinball losses for three percentiles.</p>'+
    '<p class="muted">The full archive was seen before designing these tests. The gap removes one year from each training period. It cannot turn these examples into a blind holdout or make overlapping results independent.</p>'+
    table(['Data through','Skipped','Evaluated'],cases.map(x=>[x.through,x.skipped,x.from+'–'+x.to]))+'</details>'+
    btn('scores-export','Export all '+report.trials.length+' model results','sub')+'</div>';
}

let riskIndex=2;
function riskModels(){
  const models=data.volatility,base=models[0],chosen=models[riskIndex];
  const gap=v=>(v>0?'+':'')+v.toFixed(2);
  const diff=chosen.yearly.map((x,i)=>x-base.yearly[i]);
  const spread=Math.max(.01,...models.flatMap(s=>s.yearly.map((v,i)=>Math.abs(v-base.yearly[i]))));
  const annual=diff.map((v,i)=>{
    const width=Math.abs(v)/spread*50;
    return '<div class="riskYear"><span>'+(2011+i)+'</span><div><i style="width:'+width+'%;left:'+(v<0?50-width:50)+'%;background:var('+(v<0?'--accent':'--gold')+')"></i></div><b>'+gap(v)+'</b></div>';
  }).join('');
  const description=chosen.model+' had lower absolute error in '+chosen.wins+' of '+chosen.n+' months and lower mean absolute error in '+diff.filter(v=>v<0).length+' of 12 years.';
  return '<div id="riskModels">'+header('Can a model forecast volatility?', '144 one-month-ahead forecasts for Nifty 50 volatility, January 2011 to December 2022. Errors are in annualised percentage points. Smaller is better.')+
    table(['Method','MAE','RMSE','MAE gap'],models.map((s,i)=>[s.model,s.mae.toFixed(2),s.rmse.toFixed(2),i?gap(s.gap):'Baseline']))+
    '<p class="footnote">MAE is mean absolute error. RMSE is root mean square error, which gives larger misses more weight. The gap is the change in MAE relative to repeating last month.</p>'+
    '<h3>How did the errors change by year?</h3><div class="segment" role="group" aria-label="Compare against last month">'+
    models.slice(1).map((s,i)=>'<button data-action="risk-model-'+(i+1)+'" aria-pressed="'+(riskIndex===i+1)+'">'+s.model+'</button>').join('')+'</div>'+
    '<p aria-live="polite" class="muted">'+description+'</p>'+
    '<div class="riskAxis"><span>Lower error ←</span><span>→ Higher error</span></div>'+annual+
    '<p class="footnote">Each bar shows the difference in annual mean absolute error against simply repeating the previous month’s volatility. The comparison uses the same scale for all three methods.</p>'+
    '<details class="note"><summary>How much do the sampled months matter?</summary>'+
    '<p>These ranges cover the middle 95% of 2,000 resampled differences in mean absolute error. Each draw reuses consecutive groups of months. Negative numbers favour the selected model. Both methods are always scored on the same months.</p>'+
    table(['Block length','Lower end','Upper end'],[['6 months',...chosen.six.map(gap)],['12 months',...chosen.twelve.map(gap)]])+
    '<p>Resampling wraps from the last month to the first. It leaves the fitted predictions unchanged. These ranges describe this sample and cannot establish future performance.</p></details>'+
    '<p class="footnote">Ridge uses trailing 1, 3 and 12 month log volatility averages. EWMA gives more weight to recent squared volatility, halving the weight every three months. These experiments estimate risk and stay separate from the savings simulations.</p>'+
    btn('risk-export','Export all 144 forecasts ↓','text')+'</div>';
}
