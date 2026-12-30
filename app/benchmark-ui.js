'use strict';
function historyWindow(rows,first,last){
  first.replaceChildren();last.replaceChildren();
  for(const r of rows){
    const m=r.date.slice(0,7);
    first.add(new Option(m,m));last.add(new Option(m,m));
  }
  last.selectedIndex=last.options.length-1;
}
function limitWindow(first,last){
  for(const el of first.options)el.disabled=el.value>last.value;
  for(const el of last.options)el.disabled=el.value<first.value;
}
function historyPlot(lines,names,from,to){
  const all=lines.flat(),lo=Math.min(...all),hi=Math.max(...all),span=hi-lo||1;
  const paths=lines.map((values,i)=>{
    const points=values.map((v,j)=>(j?'L':'M')+(8+704*j/(values.length-1))+' '+(194-174*(v-lo)/span)).join(' ');
    return '<path d="'+points+'" stroke="var(--'+(i?'gold':'accent')+')" fill="none" stroke-width="3" vector-effect="non-scaling-stroke"/>';
  });
  return '<div class="etfKey"><span>'+names[0]+'</span><span>'+names[1]+'</span></div>'+
    '<svg class="historyChart" role="img" aria-label="'+names[0]+' compared with '+names[1]+'. Monthly values in the table below." viewBox="0 0 720 210">'+
    '<path d="M8 194H712 M8 107H712 M8 20H712" stroke="var(--line)"/>'+paths.join('')+'</svg>'+
    '<div class="between"><span>'+from+'</span><span>'+to+'</span></div>';
}
function initBenchmarks(draw){
  const s=data.benchmarks,key=$('benchKey'),first=$('benchFrom'),last=$('benchTo');
  for(const [id,label] of Object.entries(s.labels))key.add(new Option(label,id));
  key.add(new Option('Two gold ETFs','gold'));
  function setup(){historyWindow(Benchmarks.pairs(s,key.value),first,last);}
  setup();
  key.onchange=()=>{setup();draw();};first.onchange=last.onchange=draw;
  return function(){
    limitWindow(first,last);
    const z=Benchmarks.compare(s,key.value,first.value,last.value);
    const {rows,names,gold,widest}=z,pct=x=>x.toFixed(2)+'%',money=x=>'₹'+x.toFixed(2);
    const end=rows.at(-1);
    const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
    const dashboard=r=>{
      const date=new Date(r.dashboard+'T00:00:00Z');
      const code=date.toLocaleString('en-US',{timeZone:'UTC',month:'short'}).toUpperCase()+r.dashboard.slice(0,4);
      const host=['JUL2023','AUG2023','OCT2023','NOV2023','DEC2023','JUL2024','NOV2024'].includes(code)?'':'www.';
      return link('https://'+host+'niftyindices.com/Index_Dashboard_Fixed_Income/Index_Dashboard_FixedIncome_'+code+'.pdf',r.dashboard);
    };
    $('refSummary').textContent=rows.length+' months · '+names.join(' vs ')+' · '+(gold?'Exchange closing prices':'NAV change and index total return');
    $('refPanel').innerHTML='<div class="refColumns"><section><h3>Growth of ₹100</h3>'+
      historyPlot(['left','right'].map(k=>[100,...rows.map(r=>r[k])]),names,'Opening balance',end.date)+'</section>'+
      '<section><h3>At the final close</h3>'+table(['Series','Value','Total return'],names.map((name,i)=>{
        const amount=i?z.right:z.left;
        return [name,money(amount),pct(amount-100)];
      }))+'<p>Largest monthly difference on '+widest.date+'<br>'+names[0]+' returned '+pct(widest.a)+' and '+names[1]+' returned '+pct(widest.b)+' ('+widest.gap.toFixed(2)+' percentage points).</p>'+
      (gold?'':'<p>Final index yield '+pct(end.p)+' · Modified duration '+end.q.toFixed(2)+' years. Yield and duration describe the index at that date.</p>')+'</section></div>'+
      '<p>'+(gold?'The two prices track different gold ETF units. Both come from the same adjusted exchange archive. These are price changes and exclude distributions, trading costs and tax. Neither is a spot gold quote.':
        'SBI Gilt Fund Regular Growth uses NAV changes after fund expenses. The comparison index includes interest and price changes. Holdings, credit risk and interest-rate sensitivity can differ. Each pair uses the same calendar month. Dashboard dates and trading closes are shown separately.')+'</p>'+
      '<details><summary>Monthly observations and source data</summary>'+
      table(['Close',...names,'Gap','First ₹100','Second ₹100',...(gold?['First close','Second close']:['Yield','Duration','NSE report'])],
      rows.map(r=>[r.date,pct(r.a),pct(r.b),r.gap.toFixed(2)+' pp',money(r.left),money(r.right),...(gold?[money(r.p),money(r.q)]:[pct(r.p),r.q.toFixed(2)+' yr',dashboard(r)])]))+
      '<p>'+(gold?link('https://www.hdfcfund.com/explore/mutual-funds/hdfc-gold-etf/regular','HDFC Gold ETF')+' · '+link(data.etfs.GOLDBEES.source.replace('goldbees.csv','hdfcgold.csv'),'HDFC prices')+' · '+link(data.etfs.GOLDBEES.source,'GOLDBEES prices'):
        link('https://www.niftyindices.com/Methodology/Method_NIFTY_Fixed_Income_Indices.pdf','Index methodology')+' · '+link(data.gilt.source,'SBI Gilt Fund')+' · '+s.checks+' rolling index returns checked against published rounding intervals.')+'</p></details>';
    $('refExport').onclick=()=>saveCSV(z.csv,'lakshya-benchmark-'+key.value+'-'+first.value+'-'+last.value+'.csv');
  };
}
