'use strict';
const $=id=>document.getElementById(id);
const data=globalThis.LAKSHYA_DATA;
const D=Lab.defaults;
const number=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
function rs(x) { return Number.isFinite(x)?'₹'+number.format(x):'Unreachable'; }
function short(v) {
  if(!Number.isFinite(v)) return 'Unreachable';
  if(v<1e5) return rs(v);
  return '₹'+Number((v>=1e7?v/1e7:v/1e5).toFixed(2)).toLocaleString('en-IN')+(v>=1e7?' Cr':' L');
}
const pct=v=>(v*100).toFixed(1)+'%';
const diff=v=>'<strong class="'+(v<0?'bad':'good')+'">'+(v>0?'+':'')+(v*100).toFixed(1)+' pp</strong>';
const goals=[{}, {target:1500000,saved:350000,years:6,sip:18000,step:7,equity:40},
 {target:15000000,saved:1200000,years:25,sip:25000,step:8,equity:65,glide:true},
 {target:300000,saved:50000,sip:11000,years:2,step:0,equity:0},{}];
const fieldNames={target:"Goal cost today",saved:"Already saved",sip:"Monthly contribution",years:"Years to goal",step:"Yearly step-up",
  inflation:"Inflation",goalShare:"Target success",fixed:"Fixed return",fee:"Extra annual fee",
  stop:"Pause (months)",shockYear:"Shock year",expense:"One-off expense in future ₹",crash:"Equity fall (%)",
  extraInflation:"Extra inflation",flat:"Flat years"};
function input(k) {
  const [min,max]=Lab.ranges[k];
  const unit=['years','stop','shockYear','flat'].includes(k)?'':['target','saved','sip','expense'].includes(k)?'₹':k==='extraInflation'?'pp':'%';
  const step=['inflation','fixed','fee','extraInflation','step'].includes(k)?'0.05':'1';
  return '<label class="field">'+fieldNames[k]+'<div class="entry">'+(unit==='₹'?'<span>₹</span>':'')+
  '<input type="number" required id="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" inputmode="'+(step==='1'?'numeric':'decimal')+
  '" aria-label="'+fieldNames[k]+'">'+(unit==='₹'?'':'<span>'+unit+'</span>')+'</div></label>';
}
const pair=(a,b)=>'<div class="pair">'+input(a)+input(b)+'</div>';
$('basic').innerHTML=input('target')+input('saved')+input('sip')+pair('years','step')+pair('inflation','goalShare');
$('advanced').innerHTML=pair('fixed','fee');
$('shocks').innerHTML=pair('stop','shockYear')+input('expense')+pair('crash','extraInflation')+input('flat');
document.querySelector('.layout').insertAdjacentHTML('afterbegin','<div id="mobileEdit"><button class="primary" id="edit">Edit plan inputs ↓</button></div>');
document.querySelector('aside').insertAdjacentHTML('beforeend','<button id="back" class="primary wide">See updated results ↑</button>');
let view='plan',real=false,p,draws,r,cacheKey='',timer;
const shockKeys=['expense','stop','crash','extraInflation','flat'];
const neutral={expense:0,stop:0,crash:0,extraInflation:0,flat:0};
const active=()=>shockKeys.some(k=>p[k]>0);
function assign(values) {
  for (const [k,v] of Object.entries(values)) {
    if(!$(k)) continue;
    if(k==='glide') $(k).checked=v;
    else $(k).value=v;
  }
}
function read() {
  const config={...D};
  for(const k of Object.keys(config)){
    const el=$(k);
    if (!el) continue;
    if(!el.validity.valid) throw new Error('Check '+fieldNames[k]+' ('+el.min+' to '+el.max+', step '+el.step+').');
    config[k]=k==='glide'?el.checked:(k==='history'||k==='defensive')?el.value:Number(el.value);
  }
  Lab.validate(config);
  return config;
}
function box(content,cls=''){return '<section class="box '+cls+'">'+content+'</section>';}
const header=(title,desc)=>'<h2>'+title+'</h2><p class="muted">'+desc+'</p>';
const btn=(action,label,cls='sub')=>'<button type="button" data-action="'+action+'" class="'+cls+'">'+label+'</button>';
function table(headers,rows) {
  return '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function stats(){
  const f=real&&(view==='plan'||view==='stress')?Lab.scale(p,p.years):1;
  const stat=(name,v,info)=>'<div class="stat"><span class="label">'+name+'</span><b title="'+rs(v/f)+'">'+short(v/f)+'</b><small>'+info+'</small></div>';
  return '<div class="metrics"><div class="stat"><span class="label">Paths meeting goal</span><b>'+pct(r.share)+
  '</b><div class="meter"><i style="width:'+pct(r.share)+'"></i></div><small>'+number.format(r.hits)+' of '+number.format(r.n)+' paths</small></div>'+
  stat(real?'Goal today':'Future goal',r.target,real?'Today’s purchasing power':'In '+p.years+(p.years===1?' year':' years'))+
  stat('Median balance',r.median,real?'In today’s rupees':'At the deadline')+
  stat('Average gap',r.loss,'Worst 10% of paths')+'</div>';
}
function sensitivity(){
  const shares=[1,2,3].map(block=>{
    if(p.block===block)return r.share;
    const q={...p,block};
    return Lab.run(q,Lab.sample(Lab.history(data,q),q)).share;
  });
  return '<div class="sensitivity">With 1-, 2- or 3-year blocks, <b>'+pct(Math.min(...shares))+' to '+pct(Math.max(...shares))+'</b> of paths meet the goal. '+btn('compare','Compare methods →','text')+'</div>';
}
function chartPanel(){
  return box('<div class="between stack"><h2>How your savings could grow</h2><div class="segment"><button data-action="nominal" aria-pressed="'+!real+'">Future ₹</button><button data-action="real" aria-pressed="'+real+'">Today’s ₹</button></div></div>'+
  '<div class="legend"><span class="tick"><i class="line"></i>Median</span><span class="tick"><i class="fill"></i>Middle 80%</span><span class="tick"><i class="line gold"></i>Goal cost</span></div>'+
  '<div class="chart"><svg id="plot" class="plot" tabindex="0" role="img" aria-label="Yearly balance percentiles and goal cost. Use arrow keys to inspect each year."></svg><div id="tip" hidden></div></div>'+
  '<div class="chartNote">In year '+p.years+', the middle 80% of balances span <b>'+short(r.low/(real?Lab.scale(p,p.years):1))+' to '+short(r.high/(real?Lab.scale(p,p.years):1))+
  '</b>. These are simulated ranges, not guaranteed odds.</div>');
}
function chart(){
  const svg=$('plot');
  if(!svg||$('planner').hidden)return;
  const w=svg.clientWidth,h=svg.clientHeight,l=w<460?53:70,t=12,b=h-34,right=w-10;
  const projection=view==='age';
  const comparePin=projection&&pinnedResult;
  const config=projection?ageConfig:p;
  const report=projection?ageResult:r;
  const years=projection?report.years:p.years;
  const rows=report.bands.map(v=>{
    const f=real?Lab.scale(config,v.y):1;
    return {y:v.y,low:v.low/f,high:v.high/f,mid:v.mid/f,pinned:comparePin?comparePin.bands[v.y].mid/f:0,target:(projection?v.paid:v.target)/f};
  });
  const max=Math.max(1,...rows.map(v=>Math.max(v.high,v.target,v.pinned)));
  const unit=10**Math.floor(Math.log10(max/4));
  const step=([1,1.5,2,2.5,3,4,5,6,8,10].find(q=>q*unit>=max/4)||10)*unit;
  const X=i=>l+i/years*(right-l), Y=v=>b-(b-t)*v/(4*step);
  const coords=(a,key)=>a.map(v=>X(v.y)+','+Y(v[key])).join(' ');
  let s='';
  for(let i=0;i<=4;i++){
    let y=Y(i*step);
    s+='<path d="M'+l+' '+y+' H'+right+'" stroke="var(--line)" stroke-dasharray="'+(i?'4 4':'none')+'"/>'+
    '<text x="'+(l-9)+'" y="'+(y+4)+'" text-anchor="end">'+short(i*step)+'</text>';
  }
  const labels=Math.min(years,w>540?6:3);
  for(let i=0;i<=labels;i++){
    const j=Math.round(i*years/labels);
    s+='<text x="'+X(j)+'" y="'+(b+22)+'" text-anchor="'+(i===labels?'end':i?'middle':'start')+'">'+(projection?'Age '+(config.age+j):j?'Yr '+j:'Now')+'</text>';
  }
  s+='<polygon fill="var(--soft)" points="'+coords(rows,'high')+' '+coords(rows.slice().reverse(),'low')+'"/>';
  for (const [k,color,width,dash] of [['high','var(--pale)',1,'none'],['low','var(--pale)',1,'none'],['target','var(--gold)',2,'6 5'],['mid','var(--accent)',3,'none']]){
    s+='<polyline fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" points="'+coords(rows,k)+'"/>';
  }
  if(comparePin)s+='<polyline id="pinnedLine" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 4" points="'+coords(rows,'pinned')+'"/>';
  s+=rows.filter(v=>years<=16||v.y===years).map(v=>'<circle cx="'+X(v.y)+'" cy="'+Y(v.mid)+'" r="'+(v.y===years?5:3)+'" stroke="var(--bg)" stroke-width="1.5" fill="var(--accent)"/>').join('');
  svg.innerHTML=s+'<line id="cursor" y1="'+t+'" y2="'+b+'" stroke="#387964" visibility="hidden"/>';
  const tip=$('tip');tip.hidden=true;
  let at=years;
  function focus(i){
    at=Math.min(years,Math.max(0,i));
    const v=rows[at],x=X(at);
    $('cursor').setAttribute('x1',x);$('cursor').setAttribute('x2',x);$('cursor').setAttribute('visibility','visible');
    tip.innerHTML='<strong>'+(projection?'Age '+(config.age+at):at?'Year '+at:'Today')+'</strong><br>Upper 90th &nbsp;'+rs(v.high)+'<br>Median &nbsp;'+rs(v.mid)+'<br>Lower 10th &nbsp;'+rs(v.low)+'<br>'+(projection?'Paid in':'Goal')+' &nbsp;'+rs(v.target)+(comparePin?'<br>Pinned median &nbsp;'+rs(v.pinned):'');
    tip.hidden=false;
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x>w*.52?x-tip.offsetWidth-12:x+12))+'px';
  }
  svg.onpointermove=svg.onpointerdown=e=>focus(Math.round((e.clientX-svg.getBoundingClientRect().left-l)*years/(right-l)));
  svg.onpointerleave=svg.onblur=()=>{tip.hidden=true;$('cursor').setAttribute('visibility','hidden');};
  svg.onfocus=()=>focus(at);
  svg.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();focus(at+(e.key==='ArrowRight'?1:-1));}};
}
const whatIf=options=>Lab.run({...p,...options},draws);
function recover(){
  const delta=r.required-p.sip;
  const possible=r.required<=Lab.ranges.sip[1];
  const action=possible&&delta>0?btn('increase','Try '+rs(r.required)+'/mo','primary'):btn('compare','Compare options →','primary');
  const message=!Number.isFinite(delta)?'The payment schedule cannot cover this goal.':delta>0?'Add '+rs(delta)+' to the starting monthly contribution.':'Your current plan clears the selected threshold.';
  const details='To meet the goal in '+p.goalShare+'% of these paths, the starting monthly amount is '+rs(r.required)+'. The annual step-up stays at '+p.step+'%.';
  return box('<div class="between stack"><div><div class="caps">Reverse planning</div><h2>'+message+'</h2><p class="muted">'+(Number.isFinite(delta)?details:'Review the withdrawal and contribution pause.')+'</p></div>'+action+'</div>','highlight');
}
function scenarioRows(list){
  return list.map(([name,patch])=>{
    const a=whatIf(patch);
    return [name,pct(a.share),diff(a.share-r.share),short(a.loss),rs(a.required)];
  });
}
const scenarioTable=list=>table(['Scenario','Goal met','Change','Worst 10% gap','Start for '+p.goalShare+'%'],scenarioRows(list));
function recoveryDetails(){
  const options=[['Current plan',{}],['Goal costs 10% less',{target:Math.max(1000,Math.round(.9*p.target))}]];
  if(p.years<=38) options.push(['Two extra years',{years:p.years+2}],['Two extra years + 10% more monthly',{years:p.years+2,sip:Math.min(1e7,Math.round(p.sip*1.1))}]);
  if(p.step<=23) options.push(['Step-up +2 points',{step:p.step+2}]);
  return box(header('Recovery options','Each row uses the same random draws. Extending the deadline also increases the future cost.')+
    scenarioTable(options)+'<p class="footnote">With the current contributions, '+rs(Math.floor(r.supported))+' in today’s money is the largest whole-rupee goal met in at least '+p.goalShare+'% of paths. A zero means the threshold is infeasible for a positive goal.</p>'+
    '<details class="note"><summary>Monthly amounts at other thresholds</summary>'+
    table(['Paths meeting goal','Starting amount'],[60,75,85,90,95].map(x=>[x+'%',rs(r.amountFor(x))]))+'</details>');
}
function annual(){
  return box('<details><summary>Year-by-year results · future rupees</summary>'+
    table(['Year','Equity','10th','Median','90th','Goal'],r.bands.map(v=>[v.y,v.y?pct(Lab.weight(p,v.y)):'—',rs(v.low),rs(v.mid),rs(v.high),rs(v.target)]))+'</details>');
}
function risks(){
  const note=(h,t)=>'<div class="note"><b>'+h+'</b><p>'+t+'</p></div>';
  return box(header('Risk beyond the final balance','Based on monthly portfolio growth before deposits and withdrawals.')+
  '<div class="two">'+note(pct(r.dd)+' drawdown','90th percentile of the largest peak-to-trough fall measured at month ends.')+
  note(r.wait+' years below peak','90th percentile of the longest run of year ends below a prior monthly peak. Unrecovered runs stop at the deadline.')+
  note(pct(r.below)+' behind inflation','Share of paths where portfolio growth failed to match assumed inflation.')+
  note(pct(r.cashGap)+' missed an expense','The full emergency amount was unavailable at the time of withdrawal in these paths.')+'</div>');
}
function plan(){return sensitivity()+chartPanel()+riskPanel()+recover()+recoveryDetails()+risks()+annual();}
const presets=[
  ['No shocks','Clear all five stress settings.',{}],
  ['Income interruption','Pause the first six deposits of the shock year.',{stop:6}],
  ['Medical expense','Withdraw ₹2 lakh at the end of the shock year.',{expense:200000}],
  ['Late market crash','Replace equity growth with −35% one year before the deadline.',{crash:35}],
  ['Rising costs','Raise annual inflation by 2 percentage points.',{extraInflation:2}],
  ['Flat equity market','Set the first five equity returns to zero.',{flat:5}],
  ['Combined shock','A year off, ₹1 lakh expense and a late 25% equity fall.',{stop:12,expense:100000,crash:25}]
];
function stress(){
  const base=whatIf(neutral);
  const cards=presets.map(([title,desc,change],i)=>{
    const patch={...neutral,...change,shockYear:Math.min(p.shockYear,p.years)};
    const v=whatIf(patch),selected=shockKeys.every(k=>patch[k]===p[k]);
    return '<button data-action="shock'+i+'" aria-pressed="'+selected+'" class="preset '+(selected?'selected':'')+'"><div class="between">'+title+'<span>'+pct(v.share)+'</span></div><small>'+desc+'</small><small>'+diff(v.share-base.share)+' vs no shocks</small></button>';
  }).join('');
  return box(episodePanel())+monthlyPanel()+box(header('What could knock the plan off course?','Pick one preset or combine settings in Plan inputs. The active shock follows you across views.')+
    '<div class="two">'+cards+'</div><p class="footnote">Pauses start in year '+Math.min(p.shockYear,p.years)+'. The equity fall occurs in the first month, followed by flat equity for the remainder of year '+Math.max(1,p.years-1)+', including during a flat period. All change figures are percentage points.</p>')+
    recover()+chartPanel()+risks()+recoveryDetails();
}
function priceComparison(q,z,mode){
  const ref=LakshyaCosts.priceHistory().annual;
  const options=[['Your assumption',q.inflation],['2016–2025 CPI pace',ref],['Two points higher',q.inflation+2]];
  const years=mode==='age'?q.end-q.age:q.years;
  const rows=options.map(([name,rate])=>{
    const factor=(1+(rate+q.extraInflation)/100)**years;
    const cells=[name,(rate+q.extraInflation).toFixed(2)+'%',rs(z.median/factor)];
    if(mode==='plan')cells.push(rs(q.target*factor));
    return cells;
  });
  const cols=['Scenario','Annual inflation','Median worth today'];
  if(mode==='plan')cols.push('Future cost');
  return box(header('How much will that money buy?','Keep the same simulated savings and change the price growth assumption. The historical comparison compounds ten December inflation readings.' )+
    table(cols,rows)+'<p class="footnote">The CPI pace is a reference, not a forecast. Any extra inflation shock applies to all rows. '+ '<button class="text" data-view="costs">Explore prices & tax ↗</button></p>');
}
function debtComparison(){
  const paired=Lab.history(data,p,true);
  const sample=Lab.sample(paired,p);
  const rows=['fixed','gilt'].map(defensive=>{
    const result=Lab.run({...p,defensive},sample);
    return [defensive==='gilt'?'SBI Gilt · Regular Growth':p.fixed+'% fixed',pct(result.share),short(result.median),short(result.loss),rs(result.required)];
  });
  const from=p.history==='recent'?2011:2008;
  const alt=p.defensive==='gilt'?'fixed rate':'gilt fund';
  return box(header('Fixed rate or gilt fund?', 'Both rows use identical '+from+'–2025 draws, allocation, fees and cash flows. Only the non-equity holding changes.')+
    table(['Non-equity portion','Goal met','Median','Worst 10% gap','Start for '+p.goalShare+'%'],rows)+
    '<p class="footnote">The full fixed-rate plan also includes 2006–2007, so its headline can differ from this comparison. The gilt fund lost value in '+data.gilt.negative+' of 216 months. The extra annual fee is applied on top of fund NAV returns.</p>'+btn('changeDebt','Try '+alt+' in My goal','sub wide'));
}
function compare(){
  const mixes=[0,20,40,60,80,100].map(e=>[e+'% equity',{equity:e,glide:false}]);
  mixes.push(['Taper from '+p.equity+'%',{glide:true}]);
  const delays=[0,1,3,5].filter(y=>y<p.years).map(y=>{
    const z=whatIf({delay:y});
    return [y?'After '+y+' yr':'Now',pct(z.share),short(z.median),rs(z.required),
      Number.isFinite(z.required)&&Number.isFinite(r.required)?(z.required>=r.required?'+':'−')+rs(Math.abs(z.required-r.required)):'—'];
  });
  const sensitivities=[[(p.defensive==='gilt'?'2008':'2006')+'–2025 sample',{history:'full'}],['2011–2025 sample',{history:'recent'}],
    ['Individual years',{block:1}],['Three-year blocks',{block:3}]];
  const rows=sensitivities.map(([name,patch])=>{
    const q={...p,...patch},z=Lab.run(q,Lab.sample(Lab.history(data,q),q));
    return [name,pct(z.share),short(z.median),rs(z.required)];
  });
  const smoothYear=year=>{
    const factor=year.reduce((v,m)=>v*(1+m/100),1);
    return Array(12).fill(100*(factor**(1/12)-1));
  };
  const smoothed=Lab.history(data,p).map(year=>Array.isArray(year)?smoothYear(year):
    {equity:smoothYear(year.equity),gilt:smoothYear(year.gilt)});
  const smooth=Lab.run(p,Lab.sample(smoothed,p));
  rows.push(['Annual returns smoothed',pct(smooth.share),short(smooth.median),rs(smooth.required)]);
  return priceComparison(p,r,'plan')+debtComparison()+box(header('Equity and '+(p.defensive==='gilt'?'gilt fund':'fixed-rate')+' mixes','Changes are percentage points versus your plan.')+
    scenarioTable(mixes)+'<p class="footnote">The taper reduces equity to at most 20% by the deadline, over up to five annual steps. A one-year plan keeps its initial weight. High success shares can coincide with large downside gaps.</p>')+
    box(header('The cost of waiting','Only new contributions are delayed. Existing savings stay invested and step-ups start with the first contribution year.')+
    table(['Start','Goal met','Median','Start for '+p.goalShare+'%','Monthly difference'],delays))+
    box(header('How sensitive is this result?','Change one sampling choice at a time. The recent period excludes 2008. Block length changes which returns stay together and how frequently the first and last years appear. The annual comparison smooths the selected years into constant monthly growth within each year. Neither sample covers every possible market.')+
    table(['Assumption','Goal met','Median','Start for '+p.goalShare+'%'],rows))+
    recoveryDetails();
}
function validationPanel(){
  const report=globalThis.GOAL_VALIDATION;
  if(!report||report.equityHash!==data.sha256||report.giltHash!==data.gilt.hash)
    return box(header('Validation needs a refresh','Run Build and test.cmd to match the test results to the market data.'));
  const summary=table(['Horizon','Tests','Non-overlapping','In 80% range','Model error','Baseline error'],
    report.summary.map(x=>[x.years+' yr',x.n,x.nonOverlapping,x.covered+' / '+x.n,x.brier.toFixed(3),x.baselineBrier.toFixed(3)]));
  const tests=report.rows.filter(row=>row.years===reviewYears);
  const scale=Math.max(...tests.map(row=>Math.max(row.high,row.realised)));
  const left=Math.min(...tests.map(row=>Math.min(row.low,row.realised)))*.96;
  const position=x=>Math.min(99,Math.max(0,100*(x-left)/(scale*1.02-left)));
  const bar=row=>{
    const tip=row.start+' to '+row.end+' · '+rs(row.low)+' to '+rs(row.high)+' · realised '+rs(row.realised);
    return '<div class="rangeRow" title="'+tip+'" aria-label="'+tip+'"><span>'+row.start+(row.end===row.start?'':'–'+String(row.end).slice(-2))+
      '</span><div class="rangeTrack"><i style="left:'+position(row.low)+'%;width:'+(position(row.high)-position(row.low))+
      '%"></i><b style="left:'+position(row.mid)+'%"></b><em style="left:'+position(row.realised)+'%"></em></div><strong>'+rs(row.realised)+'</strong></div>';
  };
  const options=[1,3,5].map(y=>'<button data-action="review'+y+'" aria-pressed="'+(y===reviewYears)+'">'+y+' yr</button>').join('');
  return box('<div id="historicalReview">'+header('Did later balances fall inside the projected range?',
    'Fixed research example · ₹1 lakh upfront, ₹5,000 monthly, 60% Nifty 50 and 40% SBI Gilt Fund. These tests are separate from your plan.')+
    '<div class="between stack validationTop"><b>Historical outcomes</b><div class="segment">'+options+'</div></div>'+
    '<div class="legend"><span class="tick"><i class="fill"></i>Middle 80%</span><span class="tick"><i class="medianKey"></i>Median</span><span class="tick"><i class="actualKey"></i>Realised</span></div>'+
    tests.map(bar).join('')+
    '<div class="rangeAxis"><span>'+short(left)+'</span><span>'+short(scale*1.02)+'</span></div>'+
    '<p class="footnote">Each row begins with at least eight years of earlier data. The amount at right comes from replaying the following '+reviewYears+' year'+(reviewYears===1?'':'s')+' with the same deposits. The axis is in future rupees and changes with the horizon.</p>'+
    '<div class="note"><b>How well did the success estimates perform?</b><p>The test asks whether the balance matched a hypothetical 8% annual return on the deposits. The simple baseline counts how often earlier consecutive periods met that same hurdle. Lower Brier error is better.</p></div>'+
    summary+
    '<p class="muted">The historical baseline had lower error at three and five years. Every tested outcome fell inside its 80% range. The sample is small and the longer periods overlap, so this cannot establish reliable odds for a new goal.</p>'+
    '<details class="note"><summary>Inspect '+reviewYears+'-year tests</summary>'+
    table(['Data through','End','Hurdle','Simulated','Baseline','Met'],tests.map(x=>[x.trainedThrough,x.end,rs(x.target),pct(x.predicted),pct(x.baseline),x.hit?'Yes':'No']))+
    '<p class="footnote">4,000 paths per origin with two-year blocks. Monthly rebalancing, level deposits, no shocks, extra fees or tax. Historical fund selection may bias the results. No blind holdout was used.</p>'+
    btn('validation-export','Export all 24 tests','sub wide')+'</details></div>');
}
let reviewYears=1;
function evidence(){
  const windows=Lab.replay(p,Lab.history(data,p),p.defensive==='gilt'?data.gilt.start:data.start),n=windows.length;
  const hits=windows.reduce((a,v)=>a+v.hit,0);
  const source='<a href="'+data.source+'" target="_blank" rel="noopener noreferrer">NSE Indices · Nifty 50 white paper, Exhibit 14 ↗</a>';
  return studyPanel()+box(header('Replay consecutive years',n?hits+' of '+n+' historical sequences met this goal. Your selected holdings, fees, inflation and shocks apply.':'The horizon exceeds the history selected. No complete historical window is available.')+
    (n?table(['Calendar years','End balance','Future goal','Outcome'],windows.map(v=>[v.start+'–'+v.end,rs(v.amount),rs(r.target),v.hit?'Met':v.gap?'Expense missed':'Short'])):'')+
    '<p class="footnote">Adjacent windows overlap. These observations are not independent, and the plan parameters are hypothetical. Month-end data can still hide large daily losses.</p>')+
    box(scorePanel())+validationPanel()+auditPanel()+
    box(riskModels())+
    box(header('How well did the ranges hold up?','One-year Nifty 50 total returns, tested retrospectively from 2016 to 2022. Each prediction uses only earlier years.')+
    table(['Reference','Years','80% coverage','CRPS (pp)','Brier'],data.summary.map(x=>[x.model,x.n,x.model==='Zero return'?'—':pct(x.covered),x.crps.toFixed(2),x.brier.toFixed(3)]))+
    '<p class="muted">Coverage counts actual annual returns inside the 10th–90th percentile range. CRPS measures distribution error and Brier measures error in the probability of a negative year. Smaller errors are better. Zero return is a point forecast.</p>'+
    '<div class="note"><b>Seven years cannot validate a long-term goal.</b><p>These checks cover one-year equity returns only. The planning engine samples blocks, models the non-equity holding and projects cash flows. Its success shares have no independent calibration. The years 2023–2025 are excluded from this table but visible in the full planning history.</p></div>'+
    '<details class="note"><summary>Inspect each expanding-history test</summary>'+
    table(['Test year','Low','High','Actual','Loss estimate'],data.folds.filter(v=>v.model==='Expanding history').map(v=>[v.year,v.low.toFixed(1)+'%',v.high.toFixed(1)+'%',v.actual+'%',pct(v.loss_probability)]))+'</details>')+
    box(header('Gilt fund evidence','SBI Gilt Fund · Regular Plan · Growth. AMFI scheme 101001, ISIN INF200K01982. This single managed fund is an example of government bond exposure.')+
    '<p class="muted">From 2008 to 2025, '+data.gilt.negative+' of 216 monthly changes were negative. The worst was '+data.gilt.worst.toFixed(2)+'% and the best was +'+data.gilt.best.toFixed(2)+'%. A fixed-rate scenario cannot capture these moves.</p>'+
    '<p class="muted">All 217 levels were cross-checked. For four dates the latest available NAV preceded the equity close.</p>'+
    table(['Equity close','NAV used','Days earlier'],data.gilt.gaps.map(v=>[v.date,v.observed,v.lag]))+
    '<p class="footnote">NAV means net asset value per unit. The December 2025 closing NAV of ₹66.3995 matches <a href="'+data.gilt.source+'" target="_blank" rel="noopener noreferrer">SBI’s December factsheet</a>. This sample covers one surviving fund. Its history cannot establish typical category performance.</p>')+
    box(header('Source reconciliation','The archived daily returns agree with the 2025 paper at its printed precision. The 2026 paper gives different values for both years. The cause is unknown. Both years stay outside the planner.')+
    table(['Excluded year','2025 paper','2026 paper','From daily levels'],data.conflicts.map(v=>[v.year,v.prior.toFixed(2)+'%',v.reference+'%',v.computed.toFixed(3)+'%']))+
    '<p class="footnote">NSE Indices · Exhibit 14, INR total returns · <a href="'+data.priorSource+'" target="_blank" rel="noopener noreferrer">2025 edition</a> · <a href="'+data.source+'" target="_blank" rel="noopener noreferrer">2026 edition</a></p>'+
    '<p class="footnote">Sources · <a href="https://github.com/Harshitha-282007/nifty50-volatility-forecasting/blob/1ad9549e45ad60222371db58465eedfde31b2813/data/raw/nifty50_tri.csv" target="_blank" rel="noopener noreferrer">Daily archive A</a> · <a href="https://github.com/stockpilot-hq/stockpilot-engine/blob/dd514aefa42a1a689ad374c63ae347a75ef77784/data/nifty50_tri.csv" target="_blank" rel="noopener noreferrer">Daily archive B</a>. The archives may share an upstream source.</p>')+
    box('<h2>Data and assumptions</h2><h3>Equity history</h3><p>'+source+'</p><p>240 month-end Nifty 50 total returns in rupees, 2006–2025. Two archived daily series matched on 6,824 observations through 4 December 2026. Each included calendar year matches the published annual return to one decimal place. The fixed component is a constant scenario, with no credit or price risk model. Cash flows, inflation and costs are editable assumptions.</p>'+
    '<h3>How paths are built</h3><p>Each of 4,000 paths draws blocks of '+p.block+' consecutive year(s) with replacement from the selected period. Blocks never wrap. Edge years appear less often for longer blocks. We rebalance monthly. The fixed growth rate and fee are converted to monthly factors. Deposits arrive at month end after returns and fees. The step-up is the yearly increase in deposits. It applies even after a temporary pause. Target success selects the share of paths for reverse planning.</p>'+
    '<h3>What counts as success?</h3><p>The ending balance must cover the inflation-adjusted target and any emergency expense must have been payable on its due date. Unfunded withdrawals are counted as a failure. The downside gap counts those paths as a full goal loss. The balance can recover from zero with future contributions. No borrowing is assumed. The reverse calculation solves the minimum starting contribution for each path and rounds up to whole rupees.</p>'+
    '<h3>Limits</h3><p>Goal, By age and retirement projections are pre-tax. Separate fund sale and deposit examples illustrate taxes. The goal planner excludes product-specific rules, lock-ins, trading costs and guarantees. A fixed rate is an assumption. This research tool provides no investment recommendation.</p>'+
    '<h3>By age uses separate inputs</h3><p>That view samples 216 aligned equity, gilt fund and gold ETF months from 2008–2025. Each account keeps its own deposits. Its PPF illustration assumes a new April opening and a constant rate. See the By age view for sources and limits.</p>'+
    '<p>Run seed '+Lab.seed+' · '+data.sha256.slice(0,12)+' · <a href="docs/methods.md">Method notes</a></p>','prose');
}
function readLoans(){
  return Array.from($('moreLoans').children,row=>Object.fromEntries(
    Array.from(row.querySelectorAll('input'),el=>[el.dataset.loan,el.disabled?0:el.valueAsNumber])));
}
function resetLoans(){
  $('moreLoans').replaceChildren();$('addLoan').disabled=false;
}
function addLoan(){
  const list=$('moreLoans'),group=document.createElement('fieldset');
  if(list.childElementCount>=5)return;
  const number=(name,title,val,max,min=0,step=1)=>'<label class="field">'+title+
    '<input class="entry" type="number" required min="'+min+'" max="'+max+'" step="'+step+'" data-loan="'+name+'" value="'+val+'"></label>';
  group.innerHTML='<legend></legend><div class="pair">'+number('loan','Balance (₹)',120000,1e9,1)+
    number('apr','Annual rate (%)',8,40,0,.01)+number('months','Months left',24,480,1)+
    number('reset','Rate reset month (0 = none)',0,480)+number('next','New rate (%)',9,40,0,.01)+
    '</div><button class="text" type="button">Remove loan</button>';
  const field=k=>group.querySelector('[data-loan="'+k+'"]');
  function refresh(){
    Array.from(list.children).forEach((f,i)=>f.querySelector('legend').textContent='Loan '+(i+2));
    $('addLoan').disabled=list.childElementCount>=5;
    list.dispatchEvent(new Event('input',{bubbles:true}));
  }
  group.querySelector('button').onclick=()=>{group.remove();refresh();$('addLoan').focus();};
  field('reset').oninput=()=>{field('next').disabled=field('reset').valueAsNumber===0;};
  field('reset').oninput();list.append(group);refresh();field('loan').focus();
}
function loanTable(z){
  if(z.loans.length===1)return '';
  const body=z.loans.filter(l=>l.original).map(l=>[l.id,rs(l.original),rs(l.periods[0].payment),
    l.lastDate,rs(l.paid),rs(l.periods[z.rows.length-1]?.principal??0),rs(l.arrears)]);
  return '<h3>Loan payments</h3>'+table(['Loan','Starting balance','First EMI','Scheduled last month','Paid through plan','Scheduled balance','Overdue'],body)+
    '<p class="footnote">Each month pays current instalments in loan order, then arrears in the same order. The last month shown assumes all contractual payments are made.</p>';
}
function budgetInputs(){
  const values=Object.fromEntries(Object.keys(Household.defaults).map(k=>{
    const el=$('budget-'+k);
    return [k,k==='start'?el.value:el.valueAsNumber];
  }));
  const loans=readLoans();
  return loans.length?{...values,loans}:values;
}
function budgetPanel(z,baseline){
  const months=z.rows;
  const first=months[0];
  const breakdown=months.map(v=>[v.date,rs(v.salary),rs(v.transfer),rs(v.paidLiving),rs(v.paidEMI+v.catchUp),rs(v.arrears),rs(v.one+v.two),rs(v.cash),rs(v.gap)]);
  return box('<div id="budgetCheck"><div class="caps">Household affordability · '+first.date+' to '+months.at(-1).date+'</div>'+
    header('Can your budget cover both contributions?', 'Edit income and costs under Monthly income, expenses & loan. Each month pays the current EMI, overdue instalments and living costs, then protects your reserve. The remainder funds the planned split up to each deadline.')+
    '<div class="transferHeadline"><strong>'+pct(z.both/z.n)+'</strong><span>of paths meet both goals after contribution limits, versus '+pct(baseline.both/baseline.n)+' as planned</span></div>'+
    '<p class="muted">'+(z.firstCut?'Contributions first fall short in '+z.firstCut+'. Total reduction is '+rs(z.missed)+'.':'The full contribution schedule fits.')+' '+(z.firstGap?'Unpaid household bills first appear in '+z.firstGap+' and total '+rs(z.unpaid)+'.':'All household bills fit.')+'</p>'+
    (z.extra?'<div class="note"><b>'+rs(z.extra)+' extra opening cash</b><p>This would cover all bills and scheduled deposits while maintaining your reserve each month. The largest gap occurs in '+z.tightest+'.</p></div>':'')+
    table(['First month','Amount'],[['Pay',rs(first.salary)],['Living costs',rs(first.living)],['Loan instalment',rs(first.payment)],['Reserve target',rs(first.floor)],['Goal contributions',rs(first.one+first.two)],['Closing cash',rs(first.cash)]])+
    '<p class="footnote">Deposit cash received '+rs(z.receipts)+' · Ending cash '+rs(z.cash)+' · Scheduled loan balance '+rs(z.loan)+' plus overdue instalments '+rs(z.arrears)+'. Goal success counts only the two goals. Missed instalments carry forward without penalties or additional interest. Unpaid living costs are recorded once. Cash earns no interest.</p>'+
    loanTable(z)+'<details><summary>Monthly household ledger</summary>'+table(['Month','Pay','Deposit','Living paid','Loan paid','Overdue','Goals','Cash left','New gap'],breakdown)+'</details></div>');
}
function household(){
  const second={target:Number($('otherCost').value),years:Number($('otherYears').value),saved:Number($('otherSaved').value)};
  const first=Math.round(p.sip*Number($('split').value)/100);
  $('splitLabel').textContent=$('split').value+'%';
  if(document.querySelector('#cashInputs :invalid'))throw Error('Check the monthly household amounts and budget start date.');
  if(document.querySelector('#familyForm :invalid')) throw new Error('Check second goal amounts and horizon. Enter whole rupees and 1–40 years.');
  const result=Lab.family(p,second,draws,first);
  const redirect=p.years===second.years?result:Lab.family(p,second,draws,first,true);
  const inputs=budgetInputs();
  const budget=Household.assess(inputs,p,second,first,draws,$('linkFD').checked?currentDeposit():null);
  return {second,first,result,redirect,budget,inputs,schedule:Lab.familySchedule(p,second,first)};
}
function rolloverPanel(z,redirect,schedule,second){
  if(p.years===second.years)return box('<div id="rolloverPanel">'+header('Same deadline','Both goals end in year '+p.years+'. There are no later months to redirect the freed deposits.')+'</div>');
  const next=Math.min(p.years,second.years)+1;
  const extra=schedule.reduce((s,v)=>s+v.activeMonths*v.extra,0);
  const remaining=p.years<second.years?'second goal':'first goal';
  const bar=(label,x)=>'<div class="budgetBar"><span>'+label+'</span><div><i style="width:'+(100*x.both/x.n)+'%"></i></div><b>'+pct(x.both/x.n)+'</b></div>';
  const goalRow=(label,x)=>[label,pct(x.one/x.n),pct(x.two/x.n),number.format(x.both)+' / '+number.format(x.n)];
  const payments=schedule.map(v=>[v.year,v.activeMonths,rs(v.redirectedOne),rs(v.redirectedTwo),rs(v.extra*v.activeMonths)]);
  const best=redirect.best?'The highest joint share with redirection is '+pct(redirect.best/redirect.n)+' on this sample, starting with '+rs(redirect.bestFirst)+' for the first goal and '+rs(p.sip-redirect.bestFirst)+' for the second.':'No split funds both goals in these paths.';
  return box('<div id="rolloverPanel"><div class="eyebrow">After the first deadline</div>'+
    header('What if you keep saving the full budget?', 'From year '+next+', put the entire stepped-up monthly budget toward the '+remaining+'. Previously saved balances and any surplus stay separate.')+
    '<div class="transferHeadline"><strong>'+diff((redirect.both-z.both)/z.n)+'</strong><span>change in paths meeting both goals</span></div>'+
    bar('Stop freed payments',z)+bar('Redirect payments',redirect)+
    '<p class="muted">This adds <b>'+rs(extra)+'</b> in contributions over the remaining '+(schedule.length-next+1)+(schedule.length===next?' year. In year ':' years. In year ')+next+' the scheduled total is '+rs(schedule[next-1].redirectedOne+schedule[next-1].redirectedTwo)+' per active month.</p>'+
    table(['Policy','First met','Second met','Both met'],[goalRow('Stop',z),goalRow('Redirect',redirect)])+
    '<p class="footnote">The transfer begins after the earlier deadline even if that goal fell short. A missed goal still counts as a failure. The comparison uses identical market paths and pauses. Extra deposits come from continuing to save.</p>'+
    '<details><summary>See the redirected contributions by year</summary>'+
    table(['Year','Active months','First / mo','Second / mo','Extra / yr'],payments)+
    '<p class="footnote">Payments are per active month. The final column is the additional annual contribution compared with stopping. Amounts are rounded for display.</p>'+
    '<p class="muted">'+best+'</p></details></div>');
}
function family(){
  const {second,first,result:z,redirect,schedule,budget,inputs}=household();
  const share=n=>pct(n/z.n);
  const rows=[[$('goal').value,p.years,rs(first),share(z.one)],['Second goal',second.years,rs(p.sip-first),share(z.two)]];
  return box('<div class="caps">Shared monthly budget · '+rs(p.sip)+'</div><h2 class="big">'+share(z.both)+' of paths meet both goals</h2>'+
    '<p class="muted">'+number.format(z.both)+' of '+number.format(z.n)+' shared market paths. Both goals must be funded on their own dates.</p>'+
    table(['Goal','Years','Starting amount','Met'],rows))+
    budgetPanel(budget,z)+rolloverPanel(z,redirect,schedule,second)+
    box(header('How much does the split matter?', 'With deposits stopping at each deadline, testing every whole-rupee split on these same simulated paths gives a maximum joint share of '+share(z.best)+'.')+
    '<div class="note"><b>'+ (z.best===0?'No split funds both goals in this sample.':rs(z.bestFirst)+' for the first goal · '+rs(p.sip-z.bestFirst)+' for the second')+'</b><p>This comparison uses the same paths to choose and evaluate the split. It is an in-sample illustration, not a recommended allocation.</p></div>'+
    '<p class="footnote">The two pots keep separate balances and share the same annual step-up, return history, inflation, costs and shock dates. Each taper follows its own deadline. Any emergency expense comes from the first pot only. The main results stop each contribution at its own deadline. Other views use the original single-goal amount.</p>');
}
const views={plan,stress,compare,family,evidence};
function draw(){
  clearTimeout(timer);
  if(displayPage())return;
  $('mix').textContent=$('equity').value+'%';
  $('rest').textContent=(100-$('equity').value)+'% '+($('defensive').value==='gilt'?'gilt':'fixed');

  $('title').textContent=view==='plan'?$('goal').value:({stress:'Stress tests',compare:'Compare plans',family:'Family budget',evidence:'Evidence & limits'})[view];
  $('kicker').textContent=view==='plan'?'Personal goal planner':$('goal').value;
  document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===view));
  $('familyForm').hidden=view!=='family';
  $('manyGoals').hidden=view!=='family';
  if(view==='family')manyBudgetPanel.draw();
  $('ageForm').hidden=view!=='age';$('goalInputs').hidden=view==='age';
  $('stressFields').hidden=view!=='stress' && !shockKeys.some(k=>Number($(k).value)>0||!$(k).validity.valid);
  $('edit').textContent=view==='stress'?'Edit inputs & shocks ↓':'Edit plan inputs ↓';
  try{
    if(!data) throw new Error('Missing local data. Run Build and test.cmd and refresh.');
    if(view==='age'){drawAge();return;}
    $('giltNote').hidden=$('defensive').value!=='gilt';
    $('history').options[0].textContent=$('giltNote').hidden?'2006–2025 · 20 years':'2008–2025 · 18 years';
    p=read();
    const key=p.block+'-'+p.history+'-'+p.defensive;
    if(cacheKey!==key){draws=Lab.sample(Lab.history(data,p),p);cacheKey=key;}
    r=Lab.run(p,draws,true);
    $('error').textContent='';
    $('export').disabled=false;
    $('assumptions').textContent=(p.defensive==='gilt'?'Gilt fund':'Fixed return '+p.fixed+'%')+' · extra annual fee '+p.fee+'% · '+(p.history==='full'?(p.defensive==='gilt'?'2008':'2006'):'2011')+'–2025 history. '+(p.glide?'Equity taper on. ':'')+'Before taxes and product restrictions.';
    $('badge').textContent='4,000 scenarios · '+p.years+' yr';
    $('notice').innerHTML=active()?'Shocks active · '+shockKeys.filter(k=>p[k]).map(k=>fieldNames[k]+' '+p[k]).join(' · ')+btn('clear','Clear shocks','text'):'';
    if(r.cashGap) $('notice').innerHTML+='<br>Expense missed in '+pct(r.cashGap)+' of paths. These paths fail even if savings later recover.';
    $('results').innerHTML=['evidence','family'].includes(view)?'':stats();
    $('body').innerHTML=views[view]();
    if(view==='evidence')initStudy();
    if(view==='plan')initRisk();
    chart();
  }catch(e){
    $('error').textContent=e.message;
    $('export').disabled=true;
    $('body').innerHTML=$('results').innerHTML=$('notice').innerHTML='';
    $('badge').textContent='Check inputs';
    $('assumptions').textContent='';
    if(!(e instanceof Error) || e instanceof TypeError || e instanceof ReferenceError) throw e;
  }
}
function download(){
  draw(); if($('export').disabled)return;
  if(view==='age'){saveCSV(ageCSV(),'lakshya-age-'+ageConfig.end+'.csv');return;}
  const csv=[['Lakshya','Research scenarios before tax'],['Goal',$('goal').value],
    ['Source',data.source],['SHA256',data.sha256],['Gilt NAV hash',p.defensive==='gilt'?data.gilt.hash:'unused'],['History starts',p.history==='recent'?2011:p.defensive==='gilt'?2008:2006],['Seed',Lab.seed],...Object.entries(p),
    ['Paths',r.n],['Met',r.hits],['Share',r.share],['Expense miss share',r.cashGap],
    ['Minimum monthly INR',Number.isFinite(r.required)?r.required:'Unreachable'],
    ['Mean worst decile gap INR',r.loss],['Year','Equity share','Low INR','Median INR','High INR','Goal INR'],
    ...r.bands.map(v=>[v.y,v.y?Lab.weight(p,v.y):'',v.low,v.mid,v.high,v.target])];
  if(view==='stress')csv.push(...episodeCSV());
  if (view==='family'){
    const {second,first,result:z,redirect,schedule,budget,inputs}=household();
    csv.push(['Budget inputs'],...Household.inputRows(inputs),['Linked deposit',$('linkFD').checked],['Affordable joint hits',budget.both],['Extra opening cash',budget.extra],['Tightest month',budget.tightest??'None'],Object.keys(budget.rows[0]),...budget.rows.map(Object.values));
    csv.push(['Family calculation','Single-goal rows above are before splitting'],['Other target',second.target],
      ['Other saved',second.saved],['Other years',second.years],['First SIP',first],['Second SIP',p.sip-first],
      ['Joint hits',z.both],['Best joint hits in sample',z.best],['First amount at best split',z.bestFirst],
      ['Policy','First met','Second met','Both met','Best both','Best initial amount for first'],
      ['Stop at deadline',z.one,z.two,z.both,z.best,z.bestFirst],
      ['Redirect after deadline',redirect.one,redirect.two,redirect.both,redirect.best,redirect.bestFirst],
      ['Year','Active months','Stop first per month','Stop second per month','Redirect first per month','Redirect second per month','Extra per year'],
      ...schedule.map(v=>[v.year,v.activeMonths,v.one,v.two,v.redirectedOne,v.redirectedTwo,v.extra*v.activeMonths]));
  }
  saveCSV(csv,'lakshya-'+p.years+'y.csv');
}
function saveCSV(csv,filename){
  const url=URL.createObjectURL(new Blob([csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}));
  const a=document.createElement('a');a.download=filename;a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function switchTo(next,push=true){
  document.querySelectorAll('.localGuide').forEach(el=>el.replaceChildren());
  view=next;real=false;
  if(push&&route()!==next)location.hash=next;
  draw();window.scrollTo(0,0);
}
$('inputs').onsubmit=e=>{e.preventDefault();draw();};
$('inputs').oninput=()=>{
  $('mix').textContent=$('equity').value+'%';
  $('rest').textContent=(100-$('equity').value)+'% '+($('defensive').value==='gilt'?'gilt':'fixed');
  clearTimeout(timer);timer=setTimeout(draw,200);
};
$('goal').onchange=()=>{assign({...D,...goals[$('goal').selectedIndex]});draw();};
for(const [k,v] of Object.entries(Household.defaults))$('budget-'+k).defaultValue=v;
$('addLoan').onclick=addLoan;
const manyBudgetPanel=initGoalBudget();
$('familyForm').oninput=()=>{$('export').disabled=true;clearTimeout(timer);timer=setTimeout(draw,200);};
$('reset').onclick=()=>{inspectedStart='';replayTiming[view==='age'?'age':'stress']='last';if(view==='age'){resetAge();return;}resetLoans();$('linkFD').checked=false;$('cashInputs').open=false;document.querySelectorAll('#familyForm input:not([type=checkbox])').forEach(el=>el.value=el.defaultValue);manyBudgetPanel.reset();$('goal').selectedIndex=0;assign(D);real=false;$('model').open=false;switchTo('plan');};
$('clear').onclick=()=>{assign(neutral);draw();};
$('export').onclick=download;
$('edit').onclick=()=>document.querySelector('aside').scrollIntoView({behavior:'smooth'});
$('back').onclick=()=>{draw();window.scrollTo({top:0,behavior:'smooth'});};
document.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.view){switchTo(el.dataset.view);return;}
  const action=el.dataset.action;
  if(!action||historyAction(action))return;
  if(view==='age' && action.startsWith('age-')){ageAction(action);return;}
  if(action.startsWith('review')){
    reviewYears=Number(action.slice(-1));
    const panel=$('historicalReview').parentElement;
    const top=panel.getBoundingClientRect().top;
    panel.outerHTML=validationPanel();
    window.scrollBy(0,$('historicalReview').parentElement.getBoundingClientRect().top-top);
    document.querySelector('[data-action="'+action+'"]').focus({preventScroll:true});
    return;
  }
  if(action==='validation-export'){
    const rows=globalThis.GOAL_VALIDATION.rows;
    saveCSV([Object.keys(rows[0]),...rows.map(x=>Object.values(x))],'lakshya-historical-tests.csv');
    return;
  }
  if(action==='compare'){switchTo('compare');return;}
  if(action==='nominal'||action==='real')real=action==='real';
  if(action==='changeDebt'){assign({defensive:p.defensive==='fixed'?'gilt':'fixed'});switchTo('plan');return;}
  if(action==='increase')assign({sip:r.required});
  if(action==='clear')assign(neutral);
  if(action.startsWith('shock'))assign({...neutral,...presets[+action.slice(5)][2],shockYear:Math.min(p.shockYear,p.years)});
  draw();
  if(action==='increase'||action.startsWith('shock'))window.scrollTo(0,0);
});
window.addEventListener('resize',chart);
initAge();initEdition();assign(D);view=route();draw();