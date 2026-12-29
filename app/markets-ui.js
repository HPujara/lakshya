'use strict';
const showMarkets=(()=>{
  let ready=false,z,mode='value',cursor=null,real=false;
  const colors=['var(--accent)','var(--ink)','var(--gold)','var(--sub)'];
  const strokes=['','7 4','','2 4'];
  const fmt=(v,d=2)=>v==null?'—':v.toFixed(d);
  const pc=(v,d=2)=>fmt(v,d)+'%';
  const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:1,minimumFractionDigits:0}).format(v);
  const month=i=>i==null?'—':new Date(z.dates[i]+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});
  const span=i=>month(i+1)+' – '+month(i+z.window);
  const first=()=>mode==='rolling'?z.window:0;
  const series=s=>s[mode];
  const chartValue=(s,i)=>series(s)[i-first()];
  function inspect(){
    const i=Number($('marketMonth').value);
    cursor=i;
    const {n,window}=z;
    const label=mode==='rolling'?span(i-window):month(i);
    $('marketDate').textContent=label;
    $('marketMonth').setAttribute('aria-valuetext',label);
    const w=Number($('marketPlot').dataset.w),x=51+((i-first())/Math.max(1,n-first()))*(w-57);
    const marker=$('marketMarker');
    marker.setAttribute('transform','translate('+x+',0)');
    $('marketValues').innerHTML=z.series.map((s,k)=>{
      const v=chartValue(s,i);
      const line='<svg aria-hidden="true" width="23" height="12"><path d="M0 6H23" stroke="'+colors[k]+'" stroke-width="'+(k===0?3:2)+'" stroke-dasharray="'+(strokes[k]||'none')+'"/></svg>';
      return '<div>'+line+'<span>'+s.name+'</span><b>'+(mode==='value'?money(v):pc(v))+'</b></div>';
    }).join('');
    const y=v=>Number(marker.dataset.bottom)-(v-Number(marker.dataset.min))*Number(marker.dataset.scale);
    marker.querySelectorAll('circle').forEach((el,k)=>el.setAttribute('cy',y(chartValue(z.series[k],i))));
  }
  function plot(){
    if(!z||$('marketPage').hidden)return;
    const svg=$('marketPlot'),w=Math.max(223,Math.floor(svg.clientWidth)),h=w<480?236:300;
    const l=51,r=w-6,top=16,bottom=h-27,values=z.series.flatMap(series);
    const min=Math.min(0,...values),max=Math.max(0,...values);
    const unit=10**Math.floor(Math.log10((max-min||1)/4));
    const step=unit*[1,2,2.5,5,10].find(x=>x*unit>=(max-min||1)/4);
    const lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step,scale=(bottom-top)/(hi-lo||1);
    const count=z.n-first();
    const x=k=>l+(r-l)*k/Math.max(1,count);
    const y=v=>bottom-(v-lo)*scale;
    svg.dataset.w=w;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('height',h);
    let html='';
    for(let j=0;j<=Math.round((hi-lo)/step);j++){
      const v=lo+j*step,legend=mode==='value'?'₹'+Number(v.toFixed(1)):Number(v.toFixed(2))+'%';
      html+='<path d="M'+l+' '+y(v)+'H'+r+'" stroke="'+(Math.abs(v)<1e-10?'var(--sub)':'var(--line)')+'"/><text x="'+(l-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+legend+'</text>';
    }
    const ticks=Math.min(count,Math.max(1,Math.floor((r-l)/115)));
    for(let j=0;j<=ticks;j++){
      const t=Math.round(j*count/(ticks||1));
      html+='<text x="'+x(t)+'" y="'+(h-5)+'" text-anchor="'+(j===0?'start':j===ticks?'end':'middle')+'">'+month(t+first())+'</text>';
    }
    for(const k of [3,2,1,0]){
      const points=series(z.series[k]).map((v,i)=>x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ');
      html+='<polyline fill="none" points="'+points+'" stroke="'+colors[k]+'" stroke-linejoin="round" stroke-dasharray="'+(strokes[k]||'none')+'" stroke-width="'+(k===0?2.8:1.55)+'"/>';
    }
    svg.innerHTML=html+'<g id="marketMarker" data-min="'+lo+'" data-scale="'+scale+'" data-bottom="'+bottom+'"><path d="M0 '+top+'V'+bottom+'" stroke="var(--sub)" stroke-dasharray="3 3"/>'+
      colors.map(c=>'<circle r="4" stroke="var(--bg)" stroke-width="1.5" fill="'+c+'"/>').join('')+'</g>';
    inspect();
  }
  function measure(){
    if(!z)return;
    const m=z.series[0],{n,window,p}=z;
    const period=month(0)+' to '+month(n);
    $('marketTitle').textContent={value:'Growth of ₹100',draw:'Distance below the last high',rolling:p.years+'-year rolling returns'}[mode];
    $('marketBrief').textContent=mode==='value'?'From '+period+', ₹100 grew to '+money(m.value[n])+' in your mix. That works out to '+pc(m.cagr)+' a year with monthly rebalancing.':
      mode==='draw'?m.low===0?'Your mix stayed at or above its previous high at each month-end.':
      'Your mix fell '+pc(-m.low)+' from '+month(m.peak)+' to '+month(m.trough)+'. '+(m.recovered==null?'It had not regained that peak by '+month(n)+'.':'It regained that peak in '+month(m.recovered)+', '+(m.recovered-m.trough)+' months after the low.'):
      'Your mix lost money in '+m.losses+' of '+(n-window+1)+' overlapping periods. The weakest annualised return was '+pc(m.worst)+' from '+span(m.worstStart)+'.';
    if(p.real)$('marketBrief').textContent+=' Values use '+month(0)+' prices.';
    document.querySelectorAll('#marketModes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.chart===mode));
    const range=$('marketMonth');
    range.min=first();range.max=n;range.value=Math.min(n,Math.max(first(),cursor??n));
    range.disabled=first()===n;
    $('marketWorst').textContent=mode==='rolling'?'Show weakest period →':'Jump to deepest fall →';
    $('marketWorst').disabled=mode!=='rolling'&&m.low===0;
    plot();
  }
  function tables(){
    const {p,series:s,corr,n,window}=z;
    const row=(label,fn)=>[label,...s.map(fn)];
    const cols=['Measure',...Markets.names];
    const records=table(cols,[
      row('Annual growth',a=>pc(a.cagr)),row('Annual volatility',a=>pc(a.volatility)),row('Downside deviation',a=>pc(a.downside)),
      row('Deepest fall',a=>pc(a.low)),row('Months below 0%',a=>a.negative+' / '+n),
      row('Sharpe ratio',a=>fmt(a.sharpe)),row('Sortino ratio',a=>fmt(a.sortino)),row('Calmar ratio',a=>fmt(a.calmar))]);
    const dates=table(['Holding','Peak','Lowest point','Recovered','Months from low'],s.map(a=>[a.name,a.low?month(a.peak):'—',a.low?month(a.trough):'—',a.low? a.recovered==null?'Still below':month(a.recovered):'—',a.recovered==null?'—':a.recovered-a.trough]));
    const rolling=table(['Holding','Lowest CAGR','Weakest period','Highest CAGR','Best period','Losses'],s.map(a=>[a.name,pc(a.worst),span(a.worstStart),pc(a.best),span(a.bestStart),a.losses+' / '+(n-window+1)]));
    const matrix=table(['Monthly returns',...Markets.names],corr.map((values,i)=>[Markets.names[i],...values.map(v=>v===null?'—':'<span class="marketCell" style="background:color-mix(in srgb,'+(v<0?'var(--gold)':'var(--accent)')+' '+Math.round(Math.abs(v)*20)+'%,transparent)">'+fmt(v)+'</span>')]));
    const annual=table(['Year',...Markets.names],s[0].annual.map((_,i)=>row(p.from+i,a=>pc(a.annual[i]))));
    $('marketTables').innerHTML='<section><h2>Return and risk</h2>'+records+
      '<p class="footnote">The '+pc(p.rate)+' annual reference sets the comparison rate for Sharpe and the target for downside deviation and Sortino. It is an editable assumption. A dash means the ratio is undefined.</p></section>'+
      '<section><h2>Deepest decline and recovery</h2>'+dates+
      '<p class="footnote">Only month-end values are observed. Earlier highs outside your dates and larger losses within a month are invisible here.</p></section>'+
      '<section><h2>How often did the holdings move together?</h2>'+matrix+
      '<p class="footnote">Pearson correlations of '+n+' monthly returns. +1 means the returns moved in step, −1 means they moved in opposite directions. Close to zero means little linear association.</p></section>'+
      '<section><h2>Every '+p.years+'-year holding period</h2>'+rolling+
      '<p class="footnote">Each period starts one month later. The windows share observations, so the loss counts cannot be interpreted as independent probabilities.</p></section>'+
      '<details><summary>Calendar-year returns · '+p.from+'–'+p.to+'</summary>'+annual+'</details>'+
      '<details><summary>How the figures are calculated</summary><p>Each month starts at your selected weights. The remaining share goes to the gilt fund. There are no deposits, withdrawals, additional fees, taxes or trading costs. '+(p.real?'Each monthly growth factor is divided by the same month’s CPI growth factor. Ratios use your real reference rate.':'Figures use nominal rupees.')+'</p>'+
      '<p>Monthly prices use the all-India combined CPI, 2012 = 100. This retrospective <a href="'+data.priceIndex.source+'" target="_blank" rel="noopener noreferrer">12 January 2026 release</a> includes <a href="'+data.priceIndex.note+'" target="_blank" rel="noopener noreferrer">imputed values</a> for April and May 2020. December 2025 is provisional. These revised levels never enter forecast features.</p>'+
      '<p>Compound annual growth (CAGR) uses the ratio of ending to starting wealth. Volatility uses monthly sample standard deviation multiplied by √12. Downside deviation uses the root mean square of monthly shortfalls below the equivalent monthly reference, including zeros, multiplied by √12.</p>'+
      '<p>Sharpe and Sortino divide annualised arithmetic excess return by volatility and downside deviation respectively. Calmar divides CAGR by the magnitude of the deepest peak-to-trough loss.</p>'+
      '<p>Nifty 50 gross total return, GOLDBEES closing prices and SBI Gilt Fund Regular Growth NAVs are different types of series. Gold prices exclude reinvested distributions. The fund is a single managed example. NAVs can predate equity closes. The selected dates can substantially change the results.</p><button data-view="evidence" class="text">Review the source checks →</button></details>';
  }
  function render(){
    const form=$('marketInputs'),fields=form.elements;
    const p=Object.fromEntries(Object.keys(Markets.defaults).map(k=>[k,Number(fields[k].value)]));
    p.real=real;
    const len=p.to-p.from+1;
    const hint=$('basisHint');
    document.querySelectorAll('#priceBasis button').forEach(el=>el.setAttribute('aria-pressed',(el.dataset.basis==='real')===real));
    $('referenceLabel').textContent=real?'Real rate (%/yr)':'Reference (%/yr)';
    hint.textContent=real?'After inflation uses the monthly CPI from 2014 onward.':
      p.to<2014?'Set the last year to 2014 or later to adjust for inflation.':
      p.from<2014?'After inflation will start in 2014, the first full year with a December CPI anchor.':'After inflation uses the same dates at the starting month’s prices.';
    $('priceBasis').lastElementChild.disabled=p.to<2014&&!real;
    for(const opt of fields.years.options)opt.disabled=Number(opt.value)>len;
    if(len>0&&p.years>len){p.years=1;fields.years.value='1';}
    $('marketGilt').textContent='—';
    $('marketExport').disabled=true;$('marketResults').hidden=true;z=null;
    try{
      if(!form.checkValidity())throw Error('Check the investment weights and reference rate. Use whole percentages for the mix and 0–20% for the reference.');
      z=Markets.compare(data,p);
    }catch(e){$('marketError').textContent=e.message;return;}
    if(real)hint.textContent='A ₹100 basket at the start cost '+money(100*z.priceFactor)+' at the end. The reference rate is also in real terms.';
    $('marketGilt').textContent=z.weights[2]+'%';
    $('marketError').textContent='';
    $('marketExport').disabled=false;$('marketResults').hidden=false;
    measure();tables();
  }
  return function(){
    if(ready){render();return;}
    ready=true;
    const f=$('marketInputs'),fields=f.elements;
    for(const key of ['from','to'])for(let y=2008;y<=2025;y++)fields[key].add(new Option(y,y));
    for(const y of [1,3,5,10])fields.years.add(new Option(y+' yr',y));
    const reset=()=>{
      for(const [k,v] of Object.entries(Markets.defaults))fields[k].value=v;
      basis(false);mode='value';cursor=null;render();
    };
    const basis=on=>{
      real=on;
      if(on&&Number(fields.from.value)<2014){fields.from.value='2014';cursor=null;}
      for(const key of ['from','to'])for(const opt of fields[key].options)opt.disabled=on&&Number(opt.value)<2014;
    };
    $('priceBasis').onclick=e=>{
      if(!e.target.dataset.basis)return;
      basis(e.target.dataset.basis==='real');render();
    };
    $('marketReset').onclick=reset;
    f.oninput=e=>{if(['from','to'].includes(e.target.name))cursor=null;render();};
    f.onsubmit=e=>e.preventDefault();
    $('marketExport').onclick=()=>{if(z)saveCSV(Markets.csv(z,data),'lakshya-markets-'+z.p.from+'-'+z.p.to+'.csv');};
    $('marketMonth').oninput=inspect;
    $('marketModes').onclick=e=>{if(e.target.dataset.chart){mode=e.target.dataset.chart;measure();}};
    $('marketWorst').onclick=()=>{
      const m=z.series[0];
      if(mode==='rolling')cursor=m.worstStart+z.window;
      else{mode='draw';cursor=m.trough;}
      measure();$('marketMonth').focus({preventScroll:true});
    };
    const pick=e=>{
      const svg=$('marketPlot'),rect=svg.getBoundingClientRect();
      const t=(e.clientX-rect.left-51)/(Number(svg.dataset.w)-57);
      $('marketMonth').value=first()+Math.round(t*(z.n-first()));inspect();
    };
    $('marketPlot').onpointerdown=pick;
    $('marketPlot').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)pick(e);};
    window.addEventListener('resize',plot);
    reset();
  };
})();
