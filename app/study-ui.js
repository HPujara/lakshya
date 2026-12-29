'use strict';
// All measurements come from the frozen study attached by the local build.
function studyPanel(){
  const report=globalThis.GOAL_VALIDATION;
  if(!report?.study||report.equityHash!==data.sha256||report.giltHash!==data.gilt.hash)
    return box('Rebuild Lakshya to load the matching research report.');
  return box('<div id="study"><div class="eyebrow">Monthly research &nbsp; / &nbsp; 2018–2025</div>'+
    header('Can we anticipate a volatile month?','Compare forecasts against observed Nifty 50 volatility. These retrospective tests use fixed dates and do not change your plan.')+
    '<div class="segment" aria-label="Research views" role="group">'+['Forecasts','Explain ridge','Loss risk','Diagnostics'].map((v,i)=>'<button data-study="'+i+'">'+v+'</button>').join('')+'</div>'+
    '<div id="studyContent"></div><div class="between studyEnd"><span class="footnote">Annual refits · Inputs available through the previous close</span><button class="text" id="studyExport">Export research CSV ↓</button></div></div>');
}
function initStudy(){
  if(!$('study'))return;
  const z=globalThis.GOAL_VALIDATION.study,{rows,scores,metrics,risk,years,names}=z;
  let index=rows.findIndex(r=>r.month==='2020-03'),chosen=scores[0];
  const panel=$('studyContent');
  const fmt=(x,d=2)=>x==null?'—':x.toFixed(d);
  const sign=(x,d=2)=>(x>0?'+':'')+fmt(x,d);
  const percent=x=>x==null?'—':pct(x);
  const card=(v,label)=>'<div><b>'+v+'</b><span>'+label+'</span></div>';
  const cards=(...items)=>'<div class="studyCards">'+items.join('')+'</div>';
  const detail=(title,content)=>'<details><summary>'+title+'</summary>'+content+'</details>';
  const note=t=>'<p class="footnote">'+t+'</p>';
  const opts=(arr,selected)=>arr.map((s,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+s+'</option>').join('');
  const selectedYear=()=>years[Math.floor(index/12)];
  function graph(){
    const x=i=>6+688*i/(rows.length-1);
    const ceiling=Math.ceil(Math.max(...rows.flatMap(r=>[r.actual,r.predictions[chosen.name]]))/10)*10;
    const y=v=>196-186*v/ceiling;
    const line=(f,color)=>'<polyline fill="none" stroke="'+color+'" stroke-width="2" vector-effect="non-scaling-stroke" points="'+rows.map((r,i)=>x(i)+','+y(f(r))).join(' ')+'"/>';
    return '<div class="legend"><span class="tick"><i class="line"></i>'+chosen.name+'</span><span class="tick"><i class="line gold"></i>Observed</span></div>'+
      '<div class="studyPlot"><div>'+[1,.75,.5,.25,0].map(k=>'<span>'+k*ceiling+'%</span>').join('')+'</div>'+
      '<svg id="studyPlot" role="img" aria-label="Annualised volatility. Move the month slider to inspect the two series." viewBox="0 0 700 204" preserveAspectRatio="none">'+
      [1,.75,.5,.25,0].map(k=>'<path d="M6 '+y(k*ceiling)+'H694" stroke="var(--line)"/>').join('')+
      line(r=>r.actual,'var(--gold)')+line(r=>r.predictions[chosen.name],'var(--accent)')+
      '<path id="studyCursor" stroke="var(--ink)" stroke-dasharray="3 3"/></svg></div>'+
      '<div class="between schemeAxis"><span>Jan 2018</span><span>Dec 2025</span></div>'+
      '<input type="range" id="studyMonth" aria-label="Inspect forecast month" min="0" max="'+(rows.length-1)+'" value="'+index+'">'+
      '<div class="schemeRead" aria-live="polite" id="studyRead"></div>';
  }
  function forecast(){
    const base=scores.find(s=>s.name==='Last month');
    panel.innerHTML='<label class="field">Model<select id="studyModel">'+opts(scores.map(s=>s.name),scores.indexOf(chosen))+'</select></label>'+
      cards(card(fmt(chosen.mae),'Mean absolute error'),card(fmt(base.mae),'Repeat last month'),card(sign(chosen.diff),'Difference in points'))+
      graph()+note('Errors are percentage points of annualised volatility. Lower is better. The central 95% range for the paired difference is '+sign(chosen.lo)+' to '+sign(chosen.hi)+' using six-month blocks. Ranking 20 alternatives on the same data can flatter the leader.')+
      detail('Compare all 20 forecasts',table(['Model','MAE','Signed bias','Difference','95% paired range','Sign fraction'],scores.map(s=>[s.name,fmt(s.mae),sign(s.bias),sign(s.diff),sign(s.lo)+' to '+sign(s.hi),fmt(s.signFraction,3)]))+note('MAE is mean absolute error. Differences use the same 96 months and the repeat-last-month baseline. Sign fraction counts how often flipping whole-year differences gives at least as large an absolute gap across all 256 sign patterns. Year independence is uncertain. No adjustment for multiple comparisons.'))+
      detail('Annual stability and sequence tests',table(['Test year','Training months',chosen.name,'Repeat last month','Ridge penalty'],years.map((v,i)=>[v.year,v.n,fmt(chosen.annual[i]),fmt(base.annual[i]),v.lambda]))+
        table(['Model',...z.seeds.map(k=>'Seed '+k),'Average forecast','Last only'],scores.filter(s=>s.seeds.length).map(s=>[s.name,...s.seeds.map(v=>fmt(v)),fmt(s.mae),fmt(scores.find(t=>t.name===s.name+' last only').mae)]))+
        note('Errors for three small networks. Last only retrains each network with the oldest 11 inputs masked. The first fit has just nine disjoint years of labels. A large sequence model lacks sufficient independent histories here.'))+
      detail('Do the uncertainty ranges hold up?',table(['Ridge · central 80%','Result'],[['Observed coverage',pct(metrics.covered)],['Average width',fmt(metrics.width)+' points'],['Mean pinball loss',fmt(metrics.pinball)],['Mean CRPS',fmt(metrics.crps)]])+
        note('Each band applies prior log forecast errors to the new ridge forecast. Lower pinball and distribution errors are better. Coverage can change in a crisis.'))+
      detail('Chance of volatility above 20%',note('Logistic regression Brier error '+fmt(metrics.brier,4)+' versus '+fmt(metrics.baseBrier,4)+' using the training frequency. Lower is better. Each bucket compares the average forecast with the share observed.')+
        table(['Forecast band','Months','Mean forecast','Observed'],z.calibration.map(r=>[r.from*100+'–'+r.until*100+'%',r.n,percent(r.pred),percent(r.actual)])));
    $('studyModel').onchange=e=>{chosen=scores[+e.target.value];forecast();$('studyModel').focus({preventScroll:true});};
    const slider=$('studyMonth');
    slider.oninput=()=>{
      index=Number(slider.value);
      const r=rows[index],v=r.predictions[chosen.name];
      $('studyCursor').setAttribute('d','M'+(6+688*index/(rows.length-1))+' 6V198');
      $('studyRead').innerHTML='<b>'+r.month+'</b><span>Forecast <b>'+fmt(v)+'%</b></span><span>Observed <b>'+fmt(r.actual)+'%</b></span><span>Error <b>'+fmt(Math.abs(v-r.actual))+' pts</b></span>';
      slider.setAttribute('aria-valuetext',$('studyRead').innerText);
    };
    $('studyPlot').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect();slider.value=Math.round(((e.clientX-rect.left)*700/rect.width-6)/688*(rows.length-1));slider.oninput();};
    slider.oninput();
  }
  function explain(){
    const r=rows[index],fit=selectedYear();
    const ranked=names.map((name,j)=>({name,v:r.contributions[j]})).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v));
    const max=Math.max(...ranked.map(a=>Math.abs(a.v)),.001);
    const bars=ranked.map(a=>'<div class="riskYear studyBar"><span>'+a.name+'</span><div><i style="width:'+49*Math.abs(a.v)/max+'%;left:'+(50+Math.min(0,a.v)*49/max)+'%;background:var('+(a.v>=0?'--accent':'--gold')+')"></i></div><b>'+sign(a.v,3)+'</b></div>').join('');
    panel.innerHTML='<label class="field">Forecast month<select id="explainMonth">'+opts(rows.map(v=>v.month),index)+'</select></label>'+
      cards(card(fmt(Math.exp(fit.bias))+'%','Training reference'),card(fmt(r.predictions.Ridge)+'%','Ridge forecast'),card(fmt(r.actual)+'%','Observed'))+
      '<p class="muted">Using observations through '+r.through+', the central 80% band was '+fmt(r.lo)+'% to '+fmt(r.hi)+'%. The model was fitted on '+fit.n+' earlier months.</p>'+
      '<h3>What moved this forecast?</h3>'+note('Linear SHAP values add on the log scale. Right raises the estimate, left lowers it. Exponentiating the intercept plus all contributions recovers the forecast. Correlated features share information. These are model associations.')+
      bars+'<h3>Change the prior month’s volatility</h3>'+
      '<input type="range" min="-50" max="50" value="0" id="studyShift" aria-label="Percentage change in previous volatility">'+
      '<div class="schemeRead" id="shiftResult" aria-live="polite"></div>'+
      note('Updates the one-, three- and twelve-month log averages together, holding returns and the fitted model fixed. This is a sensitivity test. It cannot establish a cause.')+
      detail('Feature importance across the test period',table(['Input','Mean |SHAP|','Error increase'],[...z.importance].sort((a,b)=>b.delta-a.delta).map(v=>[v.name,fmt(v.abs,3),sign(v.delta,3)]))+
        note('Each input was shuffled within each test year 30 times for this retrospective diagnostic. Negative values mean shuffling reduced error.'))+
      detail('Partial dependence for this year’s fit',table(['Input','Low setting','Mean setting','High setting'],names.map((name,j)=>[name,...[fit.min[j],fit.centers[j],fit.max[j]].map(v=>fmt(fit.partial[j]*Math.exp(fit.beta[j]*(v-fit.centers[j])/fit.scales[j]))+'%')]))+
        note('Each row averages model output over training observations after setting one feature to its training minimum, mean or maximum. Some combinations are artificial.'));
    $('explainMonth').onchange=e=>{index=+e.target.value;explain();$('explainMonth').focus({preventScroll:true});};
    const slider=$('studyShift');
    slider.oninput=()=>{
      const delta=Number(slider.value),log=Math.log1p(delta/100);
      const estimate=shiftedRidge(r.x,fit,delta);
      $('shiftResult').innerHTML='<span>Change <b>'+sign(delta,0)+'%</b></span><span>Prior volatility <b>'+fmt(Math.exp(r.x[0]+log))+'%</b></span><span>New forecast <b>'+fmt(estimate)+'%</b></span><span>Difference <b>'+sign(estimate-r.predictions.Ridge)+' pts</b></span>';
    };slider.oninput();
  }
  function tails(){
    panel.innerHTML='<h3>One month of losses</h3>'+note('Initial estimates use January 2008 to December 2017. A 95% value at risk (VaR) is a loss threshold. Expected shortfall averages the worst 5%. Both use monthly returns. Each later check updates the threshold using only earlier months.')+
      table(['Holding','95% VaR','Expected shortfall','Breaches / 96','Mean breach loss'],risk.analyses.map(r=>[r.name,fmt(r.var95)+'%',fmt(r.es95)+'%',r.count,r.loss===null?'—':fmt(r.loss)+'%']))+
      note('Only six initial monthly observations lie in the worst 5%. This fails the 30-exceedance screen for an extreme-value fit. Sparse breaches cannot validate a rare-loss forecast.')+
      '<h3>Same returns, different spending outcomes</h3>'+cards(card(rs(100),'Starting balance'),card(fmt(risk.forward.cash),'Historical order'),card(fmt(risk.reverse.cash),'Reverse order'))+
      note('Withdraw ₹1 at each month end for ten years from a ₹100 balance, rebalanced monthly to 60% equity, 20% gold and 20% gilt. The squared weights sum to '+fmt(risk.concentration)+'. This measures weight concentration only. The illustration assumes immediate liquidity without fees or tax. Family checks cash reserves separately.')+
      detail('Every loss threshold breach',table(['Holding','Month','Prior VaR','Realised loss'],risk.analyses.flatMap(a=>a.checks.filter(c=>c.breach).map(c=>[a.name,c.date,fmt(c.var95)+'%',fmt(c.loss)+'%']))));
  }
  function diagnostics(){
    const extrema=key=>{const v=risk.correlations.map(r=>r[key]);return [fmt(Math.min(...v)),fmt(Math.max(...v))];};
    panel.innerHTML='<h3>What the training history looks like</h3>'+note('January 2008 to December 2017 · 120 months. Large excess kurtosis signals heavier tails. Lag correlations compare adjacent months or their squared deviations.')+
    table(['Holding','Mean %','SD %','Skew','Excess kurtosis','Lag 1','Squared lag 1'],risk.analyses.map(r=>[r.name,...['mean','sd','skew','kurt','lag','squared'].map(k=>fmt(r[k]))]))+
    table(['Series','Dickey–Fuller t','Peak CUSUM','Peak date'],risk.analyses.map(r=>[r.name,fmt(r.df),fmt(r.shift),r.month]))+
    note('The first statistic screens for a unit root. The second tracks cumulative departures from the sample mean. A peak date alone cannot establish a structural break.')+
    '<h3>Rolling 24-month correlations</h3>'+table(['Pair','Lowest','Highest'],[['Equity and gold',...extrema('gold')],['Equity and gilt',...extrema('gilt')]])+
    '<h3>Unusual input histories</h3>'+table(['Month','Isolation score','Reconstruction error'],[...rows].sort((a,b)=>b.anomaly-a.anomaly).slice(0,6).map(r=>[r.month,fmt(r.anomaly,3),fmt(r.reconstruction,4)]))+
    note('Isolation depth uses 14 inputs. The one-dimensional linear autoencoder reconstructs twelve log volatility readings. Neither score removes observations or triggers a trade.');
  }
  const buttons=$('study').querySelectorAll('[data-study]');
  function open(i){
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',j===i));
    [forecast,explain,tails,diagnostics][i]();
  }
  buttons.forEach((b,i)=>b.onclick=()=>open(i));
  $('studyExport').onclick=()=>saveCSV(studyCSV(z),'lakshya-monthly-research.csv');
  open(0);
}


function shiftedRidge(x,fit,delta){
  if(!Number.isFinite(delta)||Math.abs(delta)>50)throw Error('Shift must be between −50% and +50%.');
  const shift=Math.log1p(delta/100);
  return Math.exp(x.reduce((s,v,j)=>{
    const adjusted=v+(j<3?shift/[1,3,12][j]:0);
    return s+fit.beta[j]*(adjusted-fit.centers[j])/fit.scales[j];
  },fit.bias));
}
function studyCSV(z){
  const quote=s=>s.includes(',')?'"'+s+'"':s;
  const models=Object.keys(z.rows[0].predictions),networks=Object.keys(z.rows[0].seeds);
  const metrics=['lo','hi','covered','width','pinball','crps','event','prob','base','brier','baseBrier','anomaly','reconstruction'];
  const headings=['Month','Information through','CPI release','Actual volatility',...models.map(quote),...metrics,
    ...networks.flatMap(k=>z.seeds.map(seed=>k+' seed '+seed)),...z.names.map(n=>'Input '+n),...z.names.map(n=>'Log SHAP '+n),
    'Intercept','Lambda',...z.risk.analyses.flatMap(a=>['VaR95','ES95','Loss','Breach'].map(k=>a.name+' '+k))];
  return [headings,...z.rows.map((r,i)=>{
    const year=z.years[Math.floor(i/12)];
    return [r.month,r.through,r.released,r.actual,...models.map(k=>r.predictions[k]),...metrics.map(k=>r[k]),
      ...networks.flatMap(k=>r.seeds[k]),...r.x,...r.contributions,year.bias,year.lambda,
      ...z.risk.analyses.flatMap(a=>{const c=a.checks[i];return [c.var95,c.es95,c.loss,+c.breach];})];
  })];
}
if(typeof module!=='undefined')module.exports={shiftedRidge,studyCSV};