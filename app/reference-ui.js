'use strict';
function initReferences(){
  const source=data.references,panel=$('refPanel'),summary=$('refSummary'),save=$('refExport');
  if(!source){save.disabled=true;summary.textContent='Rebuild the data bundle to load historical references.';return;}
  const {indices,funds}=source;
  const from=$('indexFrom'),to=$('indexTo'),symbol=$('navSymbol');
  const pct2=v=>v==null?'—':v.toFixed(2)+'%';
  const rupees=v=>'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const unit=v=>'₹'+v.toFixed(4);
  const signed=v=>(v>0?'+':'')+v.toFixed(3)+'%';
  const src=(url,name)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+' ↗</a>';
  const link=(slug,name)=>src('https://www.niftyindices.com/'+slug,name);
  const sources=link('docs/default-source/indices/nifty-next-50/nifty-next-50-whitepaper_2017.pdf#page=7','Nifty Next 50 · Exhibit 7')+' · '+
    link('docs/default-source/indices/nifty-500/nifty-500-whitepaper_2025.pdf#page=11','Nifty 500 · Exhibit 10')+' · '+
    [2024,2025].map(y=>link('Index_Dashboard/Index_Dashboard_DEC'+y+'.pdf#page=1','Dec '+y)).join(' · ');
  for(let y=indices.start;y<=indices.end;y++){
    from.add(new Option(y,y));to.add(new Option(y,y));
  }
  to.value=indices.end;
  for(const k of Object.keys(funds))symbol.add(new Option(data.etfs[k].name+' · '+k,k));
  symbol.value='JUNIORBEES';
  let mode='index';
  const first=$('replayFrom'),last=$('replayTo'),inspectIndex=$('replayIndex');
  for(const [key,name] of Object.entries(source.history.labels))inspectIndex.add(new Option(name,key));
  for(const r of source.history?.points||[]){
    const month=r.dashboard.slice(0,7);
    first.add(new Option(month,month));last.add(new Option(month,month));
  }
  last.selectedIndex=last.options.length-1;
  function showIndices(){
    for(const opt of from.options)opt.disabled=+opt.value>+to.value;
    for(const opt of to.options)opt.disabled=+opt.value<+from.value;
    const z=MarketReferences.indices(indices,+from.value,+to.value);
    const list=z.series,values=list.map(x=>x.cagr);
    const lo=Math.min(...values,0),hi=Math.max(...values,0),span=hi-lo||1;
    const at=v=>100*(v-lo)/span;
    const bars=list.map(s=>'<div class="refBar"><span>'+s.label+'</span><div><i style="left:'+at(Math.min(0,s.cagr))+'%;width:'+100*Math.abs(s.cagr)/span+'%;background:var(--'+(s.cagr<0?'orange':'accent')+')"></i><b style="left:'+at(0)+'%"></b></div><strong>'+pct2(s.cagr)+'</strong></div>').join('');
    summary.textContent=z.from+'–'+z.to+' · '+z.n+' full calendar year'+(z.n===1?'':'s')+' · Published total returns with dividends reinvested';
    panel.innerHTML='<div class="refColumns"><section><h3>Annualised return</h3>'+bars+'</section><section><h3>What happened to ₹100?</h3>'+
      table(['Index','End value','Down years','Lowest return'],list.map(s=>[s.label,rupees(s.wealth),s.negative,pct2(s.worst)+' ('+s.year+')']))+'</section></div>'+
      '<p class="footnote">Each series starts at the previous December close. We compound the published annual figures, rounded to two decimals. Historical index data can include periods before launch. Fund charges, taxes and trading costs are excluded.</p>'+
      '<details><summary>Calendar-year returns</summary>'+table(['Year',...list.map(s=>s.label)],
        Array.from({length:z.n},(_,i)=>[z.from+i,...list.map(s=>pct2(s.a[i]))]))+'</details>'+
      '<details><summary>Publication dates and sources</summary><p>We exclude partial years in the white papers. December dashboards supply the final full years. These observations are annual. They do not generate monthly paths.</p><p>'+sources+'</p></details>';
    save.onclick=()=>saveCSV(MarketReferences.indexCSV(z),'lakshya-indices-'+z.from+'-'+z.to+'.csv');
  }
  function showFund(){
    const key=symbol.value,z=MarketReferences.fund(source,key),s=funds[key],a=z.rows;
    const peak=Math.max(.01,Math.abs(z.extreme.premium));
    const step=720/a.length;
    const bars=a.map((r,i)=>{
      const height=88*Math.abs(r.premium)/peak;
      return '<rect x="'+(i*step+1)+'" y="'+(r.premium>0?96-height:96)+'" width="'+Math.max(1,step-2)+'" height="'+height+'" fill="var(--'+(r.premium>=0?'accent':'orange')+')"/>';
    }).join('');
    const yearRows=z.annual.map(r=>[r.year,pct2(r.price),pct2(r.nav),...(z.benchmark?[pct2(r.index),r.gap.toFixed(2)+' pp']:[])]);
    summary.textContent=a.length+' matched month ends · '+z.checked+' NAVs checked against a second archive · Largest gap by magnitude '+signed(z.extreme.premium)+' on '+z.extreme.date;
    panel.innerHTML='<div class="refColumns"><section><h3>Closing price relative to NAV</h3>'+
      '<div class="etfKey"><span>Above NAV</span><span>Below NAV</span></div>'+
      '<svg id="navChart" role="img" aria-label="Monthly premiums above zero and discounts below. Use the slider for exact values." viewBox="0 0 720 192">'+bars+
      '<path stroke="currentColor" d="M0 96H720"/><line id="navCursor" y1="0" y2="192" stroke="currentColor" stroke-width="2"/></svg>'+
      '<div class="between"><span>'+a[0].date+'</span><span>'+a.at(-1).date+'</span></div>'+
      '<label for="navMonth">Inspect month end</label><input id="navMonth" type="range" min="0" max="'+(a.length-1)+'" value="'+(a.length-1)+'">'+
      '<button class="text" id="navExtreme">Jump to largest gap →</button></section>'+
      '<section id="navReadout" aria-live="polite"></section></div>'+
      '<p class="footnote">NAV is the net asset value per fund unit. A positive gap means the exchange close was above NAV. A negative gap means it was below. We use the same trading date and unit size for both. A closing price is a historical observation, with no assurance you could trade at that price.</p>'+
      '<h3>Change over each calendar year</h3>'+table(['Year','Price','NAV',...(z.benchmark?[z.benchmark+' TRI','NAV minus index']:[])],yearRows)+
      '<p class="footnote">Price and NAV changes exclude reinvested cash distributions. '+(z.benchmark?'The total return index (TRI) includes reinvested dividends. The gap in percentage points can reflect fees, distributions, rounding and other differences.':'No matching total return index is loaded for this fund.')+'</p>'+
      '<details><summary>All month ends and unit conversions</summary>'+
        table(['Date','Close','Reported NAV','Divisor','Comparable NAV','Gap','Second archive'],a.map(r=>[r.date,rupees(r.close),unit(r.reported),r.factor,unit(r.nav),signed(r.premium),r.checked?'Matched':'—']))+'</details>'+
      '<details><summary>Source checks</summary><p>Scheme '+s.code+' · Snapshot ISIN '+s.isin+'. The first December provides a starting balance. We divide the reported NAV by subsequent split factors to match the historical price series. No missing dates are carried forward. Both NAV archives may use the same underlying report.</p>'+
      '<p>'+src(data.etfs[key].source,'Exchange price archive')+' · '+src(s.source,'NAV archive')+' · '+src('https://github.com/captn3m0/historical-mf-data/tree/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data','AMFI report archive')+'</p>'+
      (z.benchmark?'<p>'+sources+'</p>':'')+'</details>';
    const range=$('navMonth');
    function inspect(){
      const i=+range.value,r=a[i],x=(i+.5)*step;
      for(const name of ['x1','x2'])$('navCursor').setAttribute(name,x);
      range.setAttribute('aria-valuetext',r.date+' · '+signed(r.premium));
      $('navReadout').innerHTML='<div class="eyebrow">'+key+' · '+r.date+'</div><strong>'+signed(r.premium)+'</strong>'+
        '<div class="between">Exchange close <b>'+rupees(r.close)+'</b></div><div class="between">Comparable NAV <b>'+unit(r.nav)+'</b></div>'+
        '<p>'+(r.factor===1?'No split adjustment required.':'Reported NAV '+unit(r.reported)+' ÷ '+r.factor+' after unit splits.')+' '+(r.checked?'NAV matched the second archive.':'No second archive check for this date.')+'</p>';
    }
    range.oninput=inspect;
    $('navExtreme').onclick=()=>{range.value=a.indexOf(z.extreme);inspect();range.focus({preventScroll:true});};
    inspect();
    save.onclick=()=>saveCSV(MarketReferences.navCSV(source,z),'lakshya-nav-'+key+'.csv');
  }
  function showReplay(){
    for(const opt of first.options)opt.disabled=opt.value>last.value;
    for(const opt of last.options)opt.disabled=opt.value<first.value;
    const z=MarketReferences.replay(source,inspectIndex.value,first.value,last.value,
      $('replayInitial').valueAsNumber,$('replayMonthly').valueAsNumber);
    const {label,rows,balance}=z.selected,n=rows.length;
    const money=v=>'₹'+Math.round(v).toLocaleString('en-IN');
    const ceiling=Math.max(z.paid,...rows.map(r=>r.balance));
    const x=i=>n===1?710:i*700/(n-1)+10,y=v=>208-190*v/ceiling;
    function path(key,color){
      const line=n===1?'M10 '+y(z.paid)+' L710 '+y(rows[0][key]):
        rows.map((r,i)=>(i?'L':'M')+x(i)+' '+y(r[key])).join(' ');
      return '<path d="'+line+'" stroke="var(--'+color+')" stroke-width="4" fill="none"/>';
    }
    const titles=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const dashboard=r=>src((r.dashboard==='2024-04-30'?'https://niftyindices.com/':'https://www.niftyindices.com/')+'Index_Dashboard/Index_Dashboard_'+titles[+r.date.slice(5,7)-1].toUpperCase()+r.date.slice(0,4)+'.pdf#page='+(z.selected.id==='trusts'&&r.dashboard>='2024-09-01'?2:1),r.dashboard);
    const bp=v=>v===0?'Unchanged':(v>0?'+':'')+v+' bp';
    summary.textContent=label+' · '+n+(n===1?' month':' months')+' · '+money(z.paid)+' contributed · '+rupees(balance)+' at the final close';
    panel.innerHTML='<div class="refColumns"><section><h3>How the balance changed</h3>'+
      '<div class="etfKey"><span>Index value</span><span>Amount contributed</span></div>'+
      '<svg id="replayChart" role="img" aria-label="Index balance and contributions from zero to '+money(ceiling)+'. Use the slider for each closing balance." viewBox="0 0 720 218">'+
      '<path d="M10 208H710" stroke="var(--line)"/>'+path('paid','gold')+path('balance','accent')+
      '<line id="replayCursor" y1="8" y2="208" stroke="currentColor" stroke-dasharray="5 4" stroke-width="2"/>'+
      '<circle id="replayDot" r="7" fill="var(--accent)"/></svg>'+
      '<div class="between"><span>'+(n===1?rows[0].previous:rows[0].date)+'</span><span>'+rows.at(-1).date+'</span></div>'+
      '<div '+(n===1?'hidden':'')+'><label for="replayMonth">Inspect a trading close</label><input id="replayMonth" type="range" min="0" max="'+(n-1)+'" value="'+(n-1)+'" '+(n===1?'disabled':'')+'></div>'+
      '<div class="marketLinks">'+rows.map((r,i)=>r.change&&n>1?'<button class="text" data-rate="'+i+'">'+r.since+' · '+bp(r.change)+'</button>':'').join('')+'</div></section>'+
      '<section id="replayReadout" aria-live="polite"></section></div>'+
      '<p>We invest the starting sum once and add the monthly amount at the previous trading close, including the first month. Index totals include reinvested distributions. The combined Nifty REITs &amp; InvITs index tracks listed real estate and infrastructure trusts together. Fees, taxes and tracking differences are excluded. The RBI policy rate provides context only and earns no interest in this replay.</p>'+
      '<h3>Same contributions across seven indices</h3>'+table(['Index','Contributed','End value','Gain or loss'],
        z.series.map(s=>[s.label,rupees(z.paid),rupees(s.balance),rupees(s.gain)]))+
      '<details><summary>Monthly returns and RBI rates</summary>'+table(['Trading close','Return','Paid in','Value','Repo p.a.','Change','Last change','NSE dashboard'],
        rows.map(r=>[r.date,pct2(r.pct),rupees(r.paid),rupees(r.balance),pct2(r.repo),bp(r.change),r.since,dashboard(r)]))+'</details>'+
      '<details><summary>Dates, sources and limits</summary><p>NSE Indices publishes one-month total returns rounded to two decimals. This can cause small differences from the annual figures. The dashboard date can fall after the last trading day. The monthly table links to each source.</p>'+
      '<p>The repo rate is the last rate announced by the RBI at each close. Changes are measured from the preceding close in basis points. 100 basis points equal one percentage point. These dates cannot tell us whether a rate decision caused a market move. This short history is excluded from projections.</p>'+
      '<p>RBI annual report chronologies · '+[1384,1413,1443,1473].map((id,i)=>src(id===1413?'https://systemhealth.rbi.org.in/Scripts/AnnualReportPublications.aspx_Id%3D1413.html':'https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id='+id,(2022+i)+'–'+(23+i))).join(' · ')+'</p></details>';
    const range=$('replayMonth'),cursor=$('replayCursor'),dot=$('replayDot');
    function inspect(){
      const i=+range.value,r=rows[i];
      range.setAttribute('aria-valuetext',r.date);
      for(const name of ['x1','x2'])cursor.setAttribute(name,x(i));
      dot.setAttribute('cx',x(i));dot.setAttribute('cy',y(r.balance));
      $('replayReadout').innerHTML='<div class="eyebrow">'+r.date+' · '+label+'</div><strong>'+rupees(r.balance)+'</strong>'+
        [['Contributed',rupees(r.paid)],['Gain or loss',rupees(r.balance-r.paid)],['Monthly return',pct2(r.pct)],
        ['RBI repo rate',pct2(r.repo)+' p.a.'],['Change since last close',bp(r.change)]]
        .map(([k,v])=>'<div class="between"><span>'+k+'</span><b>'+v+'</b></div>').join('')+
        '<p>Rate last changed on '+r.since+'.</p>';
    }
    range.oninput=inspect;
    panel.querySelectorAll('[data-rate]').forEach(btn=>btn.onclick=()=>{
      range.value=btn.dataset.rate;inspect();range.focus({preventScroll:true});
    });
    inspect();
    save.onclick=()=>saveCSV(MarketReferences.replayCSV(source,z),'lakshya-replay-'+z.selected.id+'-'+z.from+'-'+z.to+'.csv');
  }
  const showBench=initBenchmarks(draw),showMix=initMixHistory(draw);
  function draw(){
    save.disabled=true;save.onclick=null;panel.replaceChildren();
    for(const name of ['index','nav','replay','bench','mixPast']){
      $((name==='index'?'annual':name)+'Controls').hidden=mode!==name;
      $(name+'Mode').setAttribute('aria-pressed',name===mode);
    }
    try{
      if(mode==='mixPast')showMix();else if(mode==='bench')showBench();else if(mode==='nav')showFund();else if(mode==='replay')showReplay();else showIndices();
      panel.querySelectorAll('.scroll').forEach(el=>{
        el.tabIndex=0;
        el.setAttribute('role','region');
        el.setAttribute('aria-label','Data table. Scroll horizontally for additional columns.');
        const hint=document.createElement('small');
        hint.className='refHint';hint.textContent='Scroll across for all columns →';
        el.before(hint);
      });
      save.disabled=false;
    }catch(e){summary.textContent=e.message;if(e instanceof TypeError||e instanceof ReferenceError)throw e;}
  }
  function select(next,jump=false){
    mode=next;draw();
    if(jump){$('refTitle').focus({preventScroll:true});$('references').scrollIntoView();}
  }
  for(const name of ['index','nav','replay','bench','mixPast']){
    $((name==='index'?'indices':name)+'Jump').onclick=()=>select(name,true);
    $(name+'Mode').onclick=()=>select(name);
  }
  from.onchange=to.onchange=symbol.onchange=first.onchange=last.onchange=inspectIndex.onchange=draw;
  $('replayInitial').oninput=$('replayMonthly').oninput=draw;
  draw();
}
