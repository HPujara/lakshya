'use strict';
const ReviewPage=(()=>{
  const get=id=>document.getElementById(id);
  const keys=ByAge.monthlyKeys;
  const labels=['Equity','Gold ETF','Gilt fund','Fixed rate','PPF'];
  const field=k=>get('trial-'+k);
  const money=v=>rs(Math.round(v));
  const signed=v=>Math.round(v)===0?'₹0':(v>0?'+':'−')+money(Math.abs(v));
  const end=s=>s.years.at(-1);
  const pair=(v,w)=>'<div class="reviewPair"><span>Current <b>'+v+'</b></span><span>Trial <b>'+w+'</b></span></div>';
  let base,result,today=false,delay;
  function plot(z,index){
    const series=[z.baseline.years,z.trial.years];
    const value=r=>today?r.today:r.mid;
    const last=series[0].length-1;
    const peak=Math.max(...series.flat().map(value)),max=peak||1;
    const x=i=>12+i*736/last,y=v=>224-v*202/max;
    const selected=x(index);
    const colors=['var(--gold)','var(--accent)'];
    const line=(rows,k)=>'<polyline fill="none" stroke="'+colors[k]+'" stroke-width="'+(k?3:5)+'" '+
      (k?'stroke-dasharray="9 5"':'')+' points="'+rows.map((r,i)=>x(i)+','+y(value(r))).join(' ')+'"/>';
    const dot=(rows,k)=>'<circle cx="'+selected+'" cy="'+y(value(rows[index]))+'" r="'+(k?5:8)+'" fill="'+colors[k]+'"/>';
    const grid=[0,.25,.5,.75,1].map(v=>'<path d="M12 '+y(v*max)+'H748" stroke="var(--line)"/>').join('');
    get('reviewChart').innerHTML='<div class="reviewKey"><span>━ Current</span><span>┅ Trial</span><small>Peak median '+short(peak)+'</small></div>'+
      '<svg viewBox="0 0 760 240" role="img" aria-label="Median balances. Use the age slider for amounts or open the annual table.">'+grid+series.map(line).join('')+
      '<path d="M'+selected+' 10V230" stroke="currentColor" stroke-dasharray="2 4"/>'+series.map(dot).join('')+'</svg>'+
      '<div class="between footnote"><span>Age '+z.plan.age+'</span><span>Age '+z.plan.end+'</span></div>';
  }
  function inspect(){
    if(!result)return;
    const i=Number(get('reviewYear').value)-base.age;
    const a=result.baseline.years[i],b=result.trial.years[i];
    const key=today?'today':'mid';
    get('reviewAge').textContent=a.age;
    get('reviewPoint').innerHTML=pair(money(a[key]),money(b[key]))+
      '<p class="footnote">Trial minus current at age '+a.age+' is <b>'+signed(result.delta[i][key])+'</b> in '+(today?'today’s':'future')+' rupees. Figures are rounded separately.</p>';
    get('futureView').setAttribute('aria-pressed',!today);
    get('todayView').setAttribute('aria-pressed',today);
    plot(result,i);
    if(globalThis.ReviewGuide)ReviewGuide.set(result,i);
  }
  function headline(z){
    const a=end(z.baseline),b=end(z.trial);
    const gap=z.delta.at(-1);
    const metric=(label,v)=>'<div><span>'+label+'</span><strong title="'+money(v)+'">'+short(v)+'</strong></div>';
    return '<h2>Median balance at '+a.age+'</h2><div class="reviewMetrics">'+metric('Current',a.mid)+metric('Trial',b.mid)+'</div>'+
      '<div class="reviewDelta">Difference in future rupees <b>'+signed(gap.mid)+'</b> · Change in deposits <b>'+signed(gap.paid)+'</b></div>';
  }
  function describe(z){
    const {plan:p,meta:m,baseline:a,trial:b}=z;
    const row=(name,fn)=>[name,fn(a),fn(b)];
    const cols=['At age '+p.end,'Current','Trial'];
    const summary=table(cols,[
      row('Total paid in',s=>money(end(s).paid)),row('Lower tenth',s=>money(end(s).low)),
      row('Median',s=>money(end(s).mid)),row('Upper tenth',s=>money(end(s).high)),
      row('Median in today’s rupees',s=>money(end(s).today)),row('Median available',s=>money(s.available)),
      row('Median growth',s=>money(s.gain)),row('Expense missed',s=>p.expense?pct(s.missed):'No expense')]);
    const holdings=table(['Holding','Current / mo','Trial / mo','Current share','Trial share','Trial end median'],
      a.assets.map((item,i)=>[labels[i],money(item.monthly),money(b.assets[i].monthly),pct(item.share),pct(b.assets[i].share),money(b.assets[i].mid)]));
    const yearly=table(['Age','Current paid','Trial paid','Current median','Trial median','Current today','Trial today'],
      a.years.map((v,i)=>{const w=b.years[i];return [v.age,...[v.paid,w.paid,v.mid,w.mid,v.today,w.today].map(money)];}));
    const options=Object.keys(p).filter(k=>!keys.includes(k)).map(k=>[
      ({early:'PPF early deposit',extend:'PPF extensions'})[k]||ageNames[k],typeof p[k]==='boolean'?(p[k]?'Yes':'No'):
      k.endsWith('Start')||k==='expense'?money(p[k]):p[k]+(['step','inflation','fixed','fee','ppfRate','crash','extraInflation'].includes(k)?'%':'')]);
    return '<section><h2>Range of outcomes</h2>'+summary+
      '<p>The lower and upper figures are the 10th and 90th percentiles. Paid in includes opening savings. Growth adds back any funded expense before subtracting deposits. Available excludes locked PPF.</p></section>'+
      '<section><h2>Where the money goes</h2>'+holdings+
      '<p>Shares refer to starting monthly deposits. Individual medians can come from different paths and may not add up to the portfolio median.</p></section>'+
      '<details><summary>Annual balances</summary>'+yearly+'</details>'+
      '<details><summary>How we calculated this</summary><p>Both mixes use '+number.format(m.paths)+' matching paths with seed '+m.seed+'. Each draw takes '+m.block+' consecutive year'+(m.block===1?'':'s')+' of paired equity, gold and gilt observations from '+m.start+'–'+m.end+'. Years may repeat. The same opening balances, fees and shocks apply to both mixes.</p>'+
      '<p>Flexible deposits arrive at month end and rise each year by the step-up. PPF follows a separate April-opening schedule. Today’s amounts divide each future balance by compounded annual inflation of '+Number(m.priceRise.toFixed(4))+'%. The differences compare medians before rounding. All amounts are pre-tax scenarios. Future outcomes can fall outside these ranges.</p>'+
      table(['Shared setting','Value'],options)+'</details>';
  }
  function save(){
    if(!result)return;
    const report='<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;"><title>Lakshya · Savings comparison</title>'+
      '<style>body{max-width:920px;margin:auto;padding:4%;font:15px/1.5 Arial;color:#162138}h1,h2,strong{font:normal 2em Georgia}h2,summary{font-size:1.45em;margin:1.4em 0 .6em}summary{display:block}b,strong{color:#194eaf}table{width:100%;font-size:.9em;border-collapse:collapse}td,th{white-space:nowrap;padding:6px;text-align:right;border-bottom:1px solid #ddd}tr>*:first-child{text-align:left}.scroll{overflow:auto}.reviewMetrics{display:flex;gap:8%;flex-wrap:wrap}.reviewMetrics strong,.reviewPair b{display:block}.reviewPair{display:flex;gap:10%}p{color:#455065}@page{size:A4 landscape;margin:14mm}@media print{body{padding:0;font-size:12px}.scroll{overflow:visible}tr,section{break-inside:avoid}summary,h2{break-after:avoid}}</style>'+
      '<body><b>LAKSHYA &nbsp; / &nbsp; SAVINGS REVIEW &nbsp; / &nbsp; '+document.title.match(/v[0-9]+[.0-9a-z-]*/i)[0]+'</b><h1>Monthly investment comparison</h1>'+
      '<p>Private financial illustration · All amounts in INR before tax · Age '+base.age+' to '+base.end+'. The trial changes starting monthly deposits only.</p>'+
      pair(money(result.baseline.total)+' per month',money(result.trial.total)+' per month')+headline(result)+describe(result).replaceAll('<details>','<details open>')+'</body></html>';
    const url=URL.createObjectURL(new Blob([report],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='lakshya-savings-report.html';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function clear(){
    clearTimeout(delay);
    result=null;
    get('reviewSave').disabled=true;
    get('reviewError').textContent='';
    for(const id of ['reviewNotes','reviewNumbers','reviewTotals','reviewChart','reviewPoint','reviewProblem','reviewAge'])get(id).replaceChildren();
    get('reviewResult').hidden=get('reviewGuide').hidden=true;
    if(globalThis.ReviewGuide)ReviewGuide.clear();
  }
  function update(){
    clear();
    try{
      const trial=Object.fromEntries(keys.map(k=>[k,field(k).valueAsNumber]));
      if(keys.some(k=>!field(k).validity.valid))throw Error('Use whole monthly amounts from ₹0 to ₹1 crore. PPF has a monthly maximum of ₹12,500.');
      result=LakshyaReview.review(data,{version:1,plan:base,trial});
      get('reviewTotals').innerHTML=pair(money(result.baseline.total),money(result.trial.total));
      get('reviewNumbers').innerHTML=headline(result);
      get('reviewNotes').innerHTML=describe(result)+'<p class="footnote">Save report downloads a private HTML file. Open it offline and choose Print to save a PDF. The report includes your financial inputs.</p>';
      get('reviewNotes').querySelectorAll('.scroll').forEach(el=>{
        el.tabIndex=0;el.setAttribute('role','region');
        el.setAttribute('aria-label',el.parentNode.firstElementChild.textContent+' table. Scroll horizontally for more columns.');
      });
      get('reviewResult').hidden=false;
      get('reviewSave').disabled=false;
      inspect();
    }catch(e){clear();get('reviewError').textContent=e.message;}
  }
  function fill(mix){
    keys.forEach(k=>field(k).value=mix[k]);
    update();
  }
  function open(){
    clear();
    get('reviewBody').hidden=true;
    get('reviewIntro').textContent='';
    get('reviewTitle').focus({preventScroll:true});
    const previous=base;
    try{base=readAge();}
    catch(e){get('reviewProblem').textContent='Edit By age to continue. '+e.message;return;}
    const reset=!previous||keys.some(k=>base[k]!==previous[k]);
    if(reset){
      get('reviewFields').innerHTML='<div class="reviewEntry"><b>Per month</b><b>Current</b><b>Trial (₹)</b></div>'+
        keys.map((k,i)=>'<div class="reviewEntry"><label for="trial-'+k+'">'+labels[i]+'</label><span>'+money(base[k])+'</span>'+
          '<input class="entry" type="number" min="0" max="'+(k==='ppf'?12500:1e7)+'" step="1" inputmode="numeric" required id="trial-'+k+'" aria-label="Trial '+labels[i]+' per month" value="'+base[k]+'"></div>').join('');
    }
    get('reviewIntro').textContent='Age '+base.age+' to '+base.end+' · Same market paths for both mixes · Before tax';
    const slider=get('reviewYear');
    slider.min=base.age;slider.max=base.end;slider.value=base.end;
    get('reviewPin').hidden=!pinnedMix;
    get('reviewBody').hidden=false;
    update();
  }
  get('reviewForm').oninput=()=>{clear();delay=setTimeout(update,200);};
  get('reviewForm').onsubmit=e=>{e.preventDefault();update();};
  get('reviewYear').oninput=inspect;
  get('reviewSave').onclick=save;
  get('reviewReset').onclick=()=>fill(base);
  get('reviewPin').onclick=()=>{if(pinnedMix)fill(pinnedMix);};
  get('futureView').onclick=()=>{today=false;inspect();};
  get('todayView').onclick=()=>{today=true;inspect();};
  return {open};
})();
