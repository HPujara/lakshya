/* Reference-only calculations. Preserve actual month order and publication dates. */
(function(root){
  'use strict';
  function episodes(model,focus){
    const {series,dates}=model;
    if(!Number.isInteger(focus)||!series[focus])throw Error('Choose a holding.');
    const values=series[focus].value;
    for(const s of series)if(s.value.length!==dates.length||!s.value.every(x=>Number.isFinite(x)&&x>0))
      throw Error('Check aligned month-end values.');
    const rows=[];
    let peak=0,low=0;
    function finish(end){
      if(low===peak)return;
      const changes=series.map(s=>100*(s.value[low]/s.value[peak]-1));
      rows.push({peak,low,end,changes,loss:changes[focus],duration:(end??dates.length-1)-peak});
    }
    for(let i=1;i<values.length;i++){
      if(values[i]>=values[peak]*(1-1e-13)){
        finish(i);peak=low=i;
      }else if(values[i]<values[low])low=i;
    }
    finish(null);
    rows.sort((a,b)=>a.loss-b.loss||a.peak-b.peak);
    const csv=[['Lakshya','Separate peak-to-recovery intervals',series[focus].name,model.p.real?'Real':'Nominal'],
      ['First observation',dates[0],'Last observation',dates.at(-1)],
      ['Mix equity %',model.weights[0],'Gold %',model.weights[1],'Gilt %',model.weights[2]],
      ['Peak','Low','Recovery','Months since peak to recovery or cutoff',...series.map(s=>s.name+' peak to low %')],
      ...rows.map(r=>[dates[r.peak],dates[r.low],r.end===null?'Open':dates[r.end],r.duration,...r.changes])];
    return {rows,csv};
  }
  function known(cpi,asOf){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||
       new Date(asOf).toISOString().slice(0,10)!==asOf)throw Error('Choose a valid date.');
    const records=new Map();
    for(const row of cpi.releases){
      if(row.released>asOf)continue;
      const pair=records.get(row.period)||{period:row.period};
      pair[row.stage]=row;
      records.set(row.period,pair);
    }
    const rows=[...records.values()].map(({period,provisional,final})=>{
      if(!provisional||final&&final.released<=provisional.released)throw Error('Missing or misordered releases.');
      return {period,first:provisional,final,current:final||provisional,
        basisPoints:final?Math.round(100*(final.yoy-provisional.yoy)):null};
    });
    const csv=[['Lakshya','India CPI combined 2012=100','Through',asOf],['File SHA-256',cpi.sha256],
      ['Period','First release','First level','First YoY %','Final release','Final level','Final YoY %','Revision bp','First source','Final source'],
      ...rows.map(r=>[r.period,r.first.released,r.first.level,r.first.yoy,r.final?.released??'',r.final?.level??'',
        r.final?.yoy??'',r.basisPoints??'',r.first.source,r.final?.source??''])];
    return {rows,csv};
  }
  function windows(model){
    const {dates,series}=model;
    const ranges=[['2008 sell-off','2007-12','2008-12'],['2013 midyear','2013-04','2013-08'],
      ['2020 first quarter','2019-12','2020-03'],['2022 first half','2021-12','2022-06'],
      ['Late 2024 to early 2025','2024-09','2025-02']];
    const rows=[];
    for(const [name,start,end] of ranges){
      const first=dates.indexOf(start),last=dates.indexOf(end);
      if(first<0||last<=first)continue;
      for(const s of series){
        let high=s.value[first],low=0;
        for(let i=first+1;i<=last;i++){
          high=Math.max(high,s.value[i]);low=Math.min(low,100*(s.value[i]/high-1));
        }
        rows.push([name,start,end,s.name,100*(s.value[last]/s.value[first]-1),low]);
      }
    }
    return rows;
  }
  const api={episodes,known,windows};
  if(typeof module!=='undefined')module.exports=api;else root.HistoryChecks=api;
})(globalThis);
