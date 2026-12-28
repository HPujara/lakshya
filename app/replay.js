/* Apply an observed sequence to a chosen plan year, or replay a complete window. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const L=node?require('./engine'):root.Lab;
  const A=node?require('./projection'):root.ByAge;
  const events=[2008,2013,2020];
  const marketOnly=p=>({...p,crash:0,flat:0});
  function yearIndex(p,byAge,timing){
    const n=byAge?p.end-p.age:p.years;
    if(timing==='first')return 0;
    if(timing==='middle')return Math.floor((n-1)/2);
    if(timing==='last')return n-1;
    throw Error('Invalid replay timing.');
  }
  function indexLevels(months){
    let value=100;
    const levels=[value];
    if(months?.length!==12)throw Error('Incomplete market year.');
    for(const x of months){
      if(!Number.isFinite(x)||x<=-100)throw Error('Invalid market return.');
      value*=1+x/100;
      levels.push(value);
    }
    return levels;
  }
  function episodes(data,p,draws,byAge,timing){
    const q=marketOnly(p);
    const at=yearIndex(q,byAge,timing);
    const simulate=paths=>{
      const z=byAge?A.run(q,paths,false):L.run(q,paths);
      return {low:z.low,median:z.median,high:z.high,expenseMiss:byAge?z.missed:z.cashGap,
              ...(byAge?{}:{met:z.share})};
    };
    const baseline=simulate(draws);
    const cases=events.map(year=>{
      const equity=data.monthly[year-data.start];
      const levels=indexLevels(equity);
      const gilt=data.gilt.months[year-data.gilt.start];
      const k=year-data.gold.start;
      const gold=data.gold.months[k];
      const patch=(row,observed)=>{
        if(at>=row.length)throw Error('Missing months for the specified plan year.');
        const copy=row.slice();copy[at]=observed;return copy;
      };
      let paths;
      if(byAge){
        if(!gold||!gilt||!draws.equity[k]||!draws.gold[k]||!draws.gilt[k]||data.gilt.start!==data.gold.start)
          throw Error('Missing a paired return series.');
        paths={...draws,sample:draws.sample.map(row=>patch(row,k))};
      }else{
        const observed=p.defensive==='gilt'?{equity,gilt}:equity;
        paths=draws.map(row=>patch(row,observed));
      }
      const result=simulate(paths);
      return {year,levels,equityPct:levels[12]-100,...result,delta:result.median-baseline.median};
    });
    return {planYear:at+1,timing,baseline,cases};
  }
  function calendar(start,i){
    return (start+Math.floor(i/12))+'-'+String(1+i%12).padStart(2,'0');
  }
  function windows(data,p){
    const q=marketOnly(p);
    L.validate(q);
    const paired=q.defensive==='gilt';
    const equity=data.monthly.flat(),gilt=paired?data.gilt.months.flat():[];
    const offset=paired?12*(data.gilt.start-data.start):0;
    if(paired&&(offset<0||gilt.length+offset!==equity.length))throw Error('Unaligned history.');
    const first=Math.max(offset,p.history==='recent'?equity.length-180:0);
    const n=12*p.years;
    const rows=[];
    for(let i=first;i+n<=equity.length;i++){
      const path=[];
      for(let j=i;j<i+n;j+=12){
        const e=equity.slice(j,j+12);
        path.push(paired?{equity:e,gilt:gilt.slice(j-offset,j-offset+12)}:e);
      }
      const z=L.run(q,[path]);
      rows.push({start:calendar(data.start,i),end:calendar(data.start,i+n-1),amount:z.median,
        hit:z.hits,missed:z.cashGap,drawdown:z.dd,required:z.required});
    }
    return rows;
  }
  const api={events,episodes,windows,indexLevels};
  if(node)module.exports=api;else root.LakshyaReplay=api;
})(globalThis);