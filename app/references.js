/* Annual index performance and exact-date fund comparisons. No forecast inputs. */
(function(root){
  'use strict';
  function indices(source,from,to){
    if(!Number.isInteger(from)||!Number.isInteger(to)||from>to||from<source.start||to>source.end)
      throw Error('Choose complete years within the index history.');
    const n=to-from+1;
    const series=Object.entries(source.labels).map(([key,label])=>{
      const a=source.returns[key].slice(from-source.start,to-source.start+1);
      if(a.length!==n||a.some(x=>!Number.isFinite(x)||x<=-100))throw Error('Check annual index history.');
      const wealth=a.reduce((v,x)=>v*(1+x/100),100);
      const worst=Math.min(...a);
      return {key,label,a,wealth,cagr:100*((wealth/100)**(1/n)-1),negative:a.filter(x=>x<0).length,
        worst,year:from+a.indexOf(worst)};
    });
    return {from,to,n,series,hash:source.sha256};
  }
  function fund(source,key){
    if(!Object.hasOwn(source.funds,key))throw Error('Select a fund with matched NAVs.');
    const s=source.funds[key],rows=s.observations;
    const annual=[];
    const benchmark=s.benchmark?source.indices.labels[s.benchmark]:null;
    if(rows.length!==12*(source.indices.end-s.start+1)+1)throw Error('Incomplete monthly price comparison.');
    for(let i=0;i<rows.length;i++){
      const r=rows[i],month=s.start*12-1+i;
      if(r.date.slice(0,7)!==Math.floor(month/12)+'-'+String(month%12+1).padStart(2,'0')||
         ![r.close,r.nav,r.factor,r.reported].every(x=>Number.isFinite(x)&&x>0)||
         !Number.isFinite(r.premium)||Math.abs(r.premium-100*(r.close/r.nav-1))>1e-7||
         Math.abs(r.nav-r.reported/r.factor)>1e-7)throw Error('Check dates and units of the NAV series.');
      if(i&&i%12===0){
        const year=s.start-1+i/12,previous=rows[i-12];
        const price=100*(r.close/previous.close-1),nav=100*(r.nav/previous.nav-1);
        const index=benchmark?source.indices.returns[s.benchmark][year-source.indices.start]:null;
        if(s.benchmark&&!Number.isFinite(index))throw Error('Missing total return index.');
        annual.push({year,price,nav,index,gap:index===null?null:nav-index});
      }
    }
    const extreme=rows.reduce((a,b)=>Math.abs(a.premium)>=Math.abs(b.premium)?a:b);
    return {key,rows,annual,benchmark,extreme,checked:rows.filter(r=>r.checked).length};
  }
  function indexCSV(z){
    return [['Lakshya','Published calendar-year total returns (%)'],['Annual file SHA-256',z.hash],
      ['Index','Annualised return (%)','Ending INR per 100','Negative years','Lowest year','Lowest return (%)'],
      ...z.series.map(s=>[s.label,s.cagr,s.wealth,s.negative,s.year,s.worst]),
      ['Year',...z.series.map(s=>s.label)],
      ...Array.from({length:z.n},(_,i)=>[z.from+i,...z.series.map(s=>s.a[i])])];
  }
  function navCSV(source,z){
    const s=source.funds[z.key];
    return [['Lakshya',z.key,'Scheme',s.code,'Snapshot ISIN',s.isin],
      ['NAV series SHA-256',s.sha256],['AMFI extracts SHA-256',source.checks],['Exchange prices SHA-256',s.priceHash],
      ['Index reference',z.benchmark||'No paired index'],['Index SHA-256',source.indices.sha256],
      ['Year','Closing price change (%)','NAV change (%)','Index total return (%)','NAV minus index (pp)'],
      ...z.annual.map(a=>[a.year,a.price,a.nav,a.index??'',a.gap??'']),
      ['Date','Close INR','Reported NAV INR','Split divisor','Comparable NAV INR','Premium (%)','Second archive match'],
      ...z.rows.map(r=>[r.date,r.close,r.reported,r.factor,r.nav,r.premium,r.checked?'Yes':'Unchecked'])];
  }
  function replay(source,key,from,to,initial,monthly){
    const history=source.history,all=history?.points,labels=history?.labels;
    if(!Array.isArray(all)||!all.length)throw Error('Rebuild the data bundle to load monthly history.');
    const start=all.findIndex(p=>p.dashboard.slice(0,7)===from);
    const end=all.findIndex(p=>p.dashboard.slice(0,7)===to);
    if(!Object.hasOwn(labels,key)||start<0||end<start)throw Error('Choose an index and a valid month range.');
    if(![initial,monthly].every(v=>Number.isInteger(v)&&v>=0&&v<=1000000000)||!(initial+monthly))
      throw Error('Enter whole rupees from 0 to 1,00,00,00,000 for each amount. At least one must be positive.');
    const panel=all.slice(start,end+1);
    for(const [i,p] of panel.entries()){
      const prev=panel[i-1],month=p.date.slice(0,7);
      const next=new Date(p.previous.slice(0,7)+'-01T00:00:00Z');
      next.setUTCMonth(next.getUTCMonth()+1);
      if(!Number.isFinite(+next)||next.toISOString().slice(0,7)!==month||month!==p.dashboard.slice(0,7)||
         p.date>p.dashboard||!p.since||p.since>p.date||![p.repo,p.prior].every(x=>Number.isFinite(x)&&x>0)||
         (p.repo!==p.prior&&p.since<=p.previous)||(prev&&(prev.date!==p.previous||prev.repo!==p.prior)))
        throw Error('Check the trading dates and repo history.');
    }
    const paid=initial+monthly*panel.length;
    const series=Object.entries(labels).map(([id,label])=>{
      let balance=initial;
      const rows=panel.map((p,i)=>{
        const pct=p.returns[id];
        if(!Number.isFinite(pct)||pct<=-100)throw Error('Missing or invalid monthly index return.');
        balance=(balance+monthly)*(1+pct/100);
        return {...p,pct,balance,paid:initial+(i+1)*monthly,change:Math.round((p.repo-p.prior)*100)};
      });
      return {id,label,balance,gain:balance-paid,rows};
    });
    return {from,to,initial,monthly,paid,series,selected:series.find(s=>s.id===key)};
  }
  function replayCSV(source,z){
    const {sha256,repoHash,windowHash}=source.history;
    return [['Lakshya','Historical replay with reinvested dividends before costs and tax'],
      ['Monthly SHA-256',sha256],['Window checks SHA-256',windowHash],['Repo SHA-256',repoHash],['Trust index SHA-256',source.history.trustHash],
      ['Initial INR',z.initial,'Monthly INR before return',z.monthly],
      ['Index','Total paid INR','Final INR','Gain INR'],...z.series.map(s=>[s.label,z.paid,s.balance,s.gain]),
      ['Index','Contribution date','Trading close','Dashboard date','Monthly return (%)','Total paid INR',
        'Value INR','Repo at close (% pa)','Change (bp)','Last repo change'],
      ...z.selected.rows.map(r=>[z.selected.label,r.previous,r.date,r.dashboard,r.pct,r.paid,r.balance,r.repo,r.change,r.since])];
  }
  const api={replay,replayCSV,indices,fund,indexCSV,navCSV};
  if(typeof module!=='undefined')module.exports=api;else root.MarketReferences=api;
})(globalThis);
