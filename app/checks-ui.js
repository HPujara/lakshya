'use strict';
function initHistoryChecks(){
  const cpi=data.vintages,asOf=$('cpiAsOf'),holder=$('fallSeries');
  function jump(button,section){
    $(button).onclick=()=>{
      $(section).scrollIntoView();$(section).querySelector('h2').focus({preventScroll:true});
    };
  }
  jump('cpiJump','cpiHistory');jump('fallJump','fallHistory');
  for(const d of new Set(cpi.releases.map(r=>r.released)))asOf.add(new Option(d,d));
  asOf.selectedIndex=asOf.options.length-1;
  function prices(){
    const {rows,csv}=HistoryChecks.known(cpi,asOf.value),last=rows.at(-1).current;
    const closed=rows.filter(r=>r.final),changed=closed.filter(r=>r.basisPoints);
    $('cpiSummary').textContent='Latest month available in this sample · '+last.period+' · '+last.yoy.toFixed(2)+'% '+last.stage+' · '+changed.length+' revisions in '+closed.length+' final readings';
    const link=r=>'<a href="'+r.source+'" target="_blank" rel="noopener noreferrer">'+r.released+' ↗</a>';
    $('cpiReleaseRows').innerHTML=table(['Month','First release','First index','First rate','Final release','Final index','Final rate','Change'],
      rows.map(r=>[r.period,link(r.first),r.first.level.toFixed(1),r.first.yoy.toFixed(2)+'%',r.final?link(r.final):'Pending',
        r.final?.level.toFixed(1)??'—',r.final?r.final.yoy.toFixed(2)+'%':'—',
        r.basisPoints==null?'—':(r.basisPoints>0?'+':'')+r.basisPoints+' bp']));
    $('cpiReleaseRows').querySelector('.scroll').tabIndex=0;
    $('cpiReleaseSave').onclick=()=>saveCSV(csv,'lakshya-cpi-through-'+asOf.value+'.csv');
  }
  asOf.onchange=prices;prices();
  Markets.names.forEach((name,i)=>holder.add(new Option(name,i)));
}
function drawFalls(model){
  const select=$('fallSeries'),focus=+select.value,{rows,csv}=HistoryChecks.episodes(model,focus);
  const fmt=v=>(v>0?'+':'')+v.toFixed(2)+'%';
  const dates=model.dates;
  $('fallSummary').textContent=Markets.names[focus]+' · '+rows.length+' separate declines · '+
    (model.p.real?'After inflation':'Nominal')+' · '+dates[0]+' to '+dates.at(-1);
  const output=$('fallDetails');
  output.innerHTML=rows.length?'<div class="fallList">'+rows.slice(0,5).map(r=>
    '<div><span>'+dates[r.peak]+' → '+dates[r.low]+'</span><div><i style="width:'+100*r.loss/rows[0].loss+'%"></i></div><b>'+fmt(r.loss)+'</b></div>').join('')+'</div>'+
    '<details><summary>All declines and recoveries</summary>'+table(['Peak','Low','Recovered','Months from peak',...Markets.names],
    rows.map(r=>[dates[r.peak],dates[r.low],r.end===null?'Open':dates[r.end],r.duration+(r.end===null?'+':''),...r.changes.map(fmt)]))+'</details>':
    '<p>No month ended below an earlier high in this range.</p>';
  if(rows.length)output.querySelector('.scroll').tabIndex=0;
  const comparisons=HistoryChecks.windows(model);
  if(comparisons.length){
    const headers=['Period','From','To','Asset','Return','Worst drawdown'];
    output.insertAdjacentHTML('beforeend','<details id="crisisWindows"><summary>Compare selected market stress periods</summary>'+
      table(headers,comparisons.map(row=>[...row.slice(0,4),...row.slice(4).map(fmt)]))+
      '<p>Only complete windows inside the chosen years appear. Each return runs from the first month-end to the last. Drawdown measures the worst fall from a running high within that window. Periods were selected retrospectively.</p></details>');
    $('crisisWindows').querySelector('.scroll').tabIndex=0;
    csv.push(['Selected historical periods','Percent'],headers,...comparisons);
  }
  select.onchange=()=>drawFalls(model);
  $('fallExport').onclick=()=>saveCSV(csv,'lakshya-declines-'+model.p.from+'-'+model.p.to+'.csv');
}
