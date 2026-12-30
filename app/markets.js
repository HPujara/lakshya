/* Historical monthly comparisons. Returns and input weights are in percentage points. */
(function(root){
  'use strict';
  const defaults={from:2008,to:2025,equity:60,gold:10,rate:5,years:3};
  const names=['Your mix','Nifty 50 TRI','Gold ETF','Gilt fund'];
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const mean=a=>sum(a)/a.length;
  const squares=a=>sum(a.map(x=>x*x));
  function centered(a){const m=mean(a);return a.map(x=>x-m);}
  const ratio=(a,b)=>Math.abs(b)<1e-12?null:a/b;
  const ym=i=>Math.floor(i/12)+'-'+String(1+i%12).padStart(2,'0');
  function validate(a){
    if(!Array.isArray(a)||a.length<2)throw Error('Supply at least two monthly returns.');
    for(const x of a)if(!Number.isFinite(x)||x<=-100)throw Error('Invalid monthly return.');
  }
  function correlation(a,b){
    validate(a);validate(b);
    if(a.length!==b.length)throw Error('Observation counts differ.');
    const x=centered(a),y=centered(b);
    const r=ratio(sum(x.map((v,i)=>v*y[i])),Math.sqrt(squares(x)*squares(y)));
    return r===null?null:Math.max(-1,Math.min(1,r));
  }
  function stats(a,rate,window){
    validate(a);
    if(!Number.isInteger(window)||window<1||window>a.length)throw Error('Choose a window within the sample.');
    if(!Number.isFinite(rate)||rate<0||rate>20)throw Error('Enter an annual reference rate between 0 and 20%.');
    const n=a.length, monthly=100*Math.expm1(Math.log1p(rate/100)/12);
    const volatility=Math.sqrt(12*squares(centered(a))/(n-1));
    const downside=Math.sqrt(12*squares(a.map(x=>Math.min(0,x-monthly)))/n);
    const excess=12*(mean(a)-monthly);
    const value=[100],draw=[0],rolling=[],annual=[];
    let high=0,peak=0,trough=0,low=0;
    for(let t=1;t<=n;t++){
      value.push(value[t-1]*(1+a[t-1]/100));
      if(value[t]>=value[high]*(1-1e-13))high=t;
      draw.push(100*(value[t]/value[high]-1));
      if(draw[t]<low){low=draw[t];peak=high;trough=t;}
      if(t>=window)rolling.push(100*((value[t]/value[t-window])**(12/window)-1));
      if(t%12===0)annual.push(100*(value[t]/value[t-12]-1));
    }
    const recovered=low===0?null:value.findIndex((v,i)=>i>trough&&v>=value[peak]*(1-1e-13));
    const cagr=100*((value[n]/100)**(12/n)-1);
    const worst=Math.min(...rolling),best=Math.max(...rolling);
    return {a,value,draw,rolling,annual,cagr,volatility,downside,low,peak,trough,
      recovered:recovered===-1?null:recovered,negative:a.filter(x=>x<0).length,
      sharpe:ratio(excess,volatility),sortino:ratio(excess,downside),calmar:ratio(cagr,-low),
      worst,best,worstStart:rolling.indexOf(worst),bestStart:rolling.indexOf(best),
      losses:rolling.filter(x=>x< -1e-10).length};
  }
  function compare(data,p){
    if(!data?.monthly||!data.gold?.months||!data.gilt?.months)throw Error('Missing historical inputs. Rebuild the local data.');
    if(!Number.isInteger(p.from)||!Number.isInteger(p.to)||p.from<2008||p.to>2025||p.from>p.to)
      throw Error('Choose consecutive years within 2008–2025.');
    if(![1,3,5,10].includes(p.years)||p.years>p.to-p.from+1)throw Error('Select a shorter rolling window.');
    const weights=[p.equity,p.gold,100-p.equity-p.gold];
    if(!weights.every(x=>Number.isInteger(x)&&x>=0&&x<=100))throw Error('Use whole percentages. Equity and gold together cannot exceed 100%.');
    const cols=[[data.start,data.monthly],[data.gold.start,data.gold.months],[data.gilt.start,data.gilt.months]].map(([first,years])=>{
      const a=[];
      for(let year=p.from;year<=p.to;year++){
        const row=years[year-first];
        if(!Array.isArray(row)||row.length!==12)throw Error('Missing market history in '+year+'.');
        validate(row);a.push(...row);
      }
      return a;
    });
    const mix=cols[0].map((_,i)=>sum(weights.map((w,k)=>cols[k][i]*w/100)));
    const window=p.years*12,n=mix.length;
    const dates=Array.from({length:n+1},(_,i)=>ym(p.from*12+i-1));
    let prices=null;
    if(p.real){
      if(p.from<2014)throw Error('Monthly CPI comparisons need a December anchor. Choose 2014 or later.');
      prices=dates.map(k=>data.priceIndex?.levels?.[k]);
      if(prices.some(v=>!Number.isFinite(v)||v<=0))throw Error('Monthly CPI is incomplete. Rebuild the local snapshot.');
    }
    const series=[mix,...cols].map((a,i)=>{
      const returns=prices?a.map((v,t)=>100*((1+v/100)*prices[t]/prices[t+1]-1)):a;
      return {...stats(returns,p.rate,window),name:names[i]};
    });
    const corr=series.map(s=>series.map(t=>correlation(s.a,t.a)));
    const priceFactor=prices?prices[n]/prices[0]:1;
    return {p:{...p},weights,series,corr,dates,n,window,prices,priceFactor};
  }
  function csv(model,data){
    const {p,weights,series,corr,dates,n,window,prices}=model;
    const fields=['cagr','volatility','downside','sharpe','sortino','calmar','low','negative','worst','best','losses'];
    const date=i=>i==null?'':dates[i];
    const rows=[['Lakshya historical comparison','Percentages except ratios and counts'],
      ['Price basis',prices?'Constant INR at '+dates[0]:'Nominal INR'],
      ...(prices?[['CPI base','2012=100'],['CPI vintage',data.priceIndex.vintage],['CPI source',data.priceIndex.source],['CPI SHA256',data.priceIndex.hash]]:[]),
      ['First return',dates[1]],['Last return',dates[n]],['Rebalanced','Monthly'],
      ['Equity pct','Gold ETF pct','Gilt fund pct'],weights,['Annual reference pct',p.rate],
      ['Rolling months',window],['Overlapping windows',n-window+1],['Source inventory',data.audit?.fingerprint||''],
      ['Series',...fields,'Peak','Trough','Recovery','Worst window start','Best window start'],
      ...series.map(s=>[s.name,...fields.map(k=>s[k]),s.low?date(s.peak):'',s.low?date(s.trough):'',date(s.recovered),date(s.worstStart+1),date(s.bestStart+1)]),
      ['Monthly correlations',...names],...corr.map((row,i)=>[names[i],...row]),
      ['Calendar year',...names],...series[0].annual.map((_,i)=>[p.from+i,...series.map(s=>s.annual[i])]),
      ['Month',...names.flatMap(name=>['Return pct','Index','Drawdown pct','Rolling CAGR pct'].map(k=>name+' '+k)),...(prices?['CPI','CPI status']:[])]];
    for(let i=0;i<=n;i++)rows.push([dates[i],...series.flatMap(s=>[s.a[i-1],s.value[i],s.draw[i],s.rolling[i-window]]),...(prices?[prices[i],data.priceIndex.flags[dates[i]]||'published']:[])]);
    return rows;
  }
  function pairPrices(funds,left,right,from,to){
    if(!funds||left===right||![left,right].every(k=>Object.hasOwn(funds,k)))throw Error('Choose two different ETFs.');
    const a=funds[left],b=funds[right];
    const start=Math.max(a.start,b.start),end=Math.min(a.end,b.end);
    from=from??start;to=to??end;
    if(![start,end,from,to].every(Number.isInteger)||from<start||to>end||to<from)
      throw Error('Use years covered by both ETFs.');
    const series=[a,b].map(s=>{
      if(!Array.isArray(s.returns)||s.returns.length!==12*(s.end-s.start+1))throw Error('Incomplete ETF history.');
      return stats(s.returns.slice(12*(from-s.start),12*(to-s.start+1)),0,12);
    });
    const dates=Array.from({length:series[0].a.length+1},(_,i)=>ym(from*12-1+i));
    return {left,right,from,to,dates,series,correlation:correlation(series[0].a,series[1].a)};
  }
  function priceCSV(z,funds){
    const {left,right,from,to,dates,series:[a,b]}=z;
    return [['Lakshya','ETF closing prices in INR','No distribution reinvestment'],
      ['From',from,'To',to],['Symbol','Source','SHA-256'],
      ...[left,right].map(key=>[key,funds[key].source,funds[key].sha256]),
      ['Return correlation',z.correlation??'Undefined'],
      ['Month',left+' return (%)',right+' return (%)',left+' value',right+' value',left+' drawdown (%)',right+' drawdown (%)'],
      ...dates.map((d,i)=>[d,a.a[i-1]??'',b.a[i-1]??'',a.value[i],b.value[i],a.draw[i],b.draw[i]])];
  }
  const api={defaults,names,compare,stats,correlation,csv,pairPrices,priceCSV};
  if(typeof module!=='undefined')module.exports=api;else root.Markets=api;
})(globalThis);
