'use strict';
const path=require('node:path');
const sum=x=>x.reduce((a,b)=>a+b,0),mean=x=>sum(x)/x.length;
function sd(x){const m=mean(x);return Math.sqrt(mean(x.map(v=>(v-m)**2)));}
const dot=(x,y)=>sum(x.map((v,i)=>v*y[i]));
function corr(x,y){
  const a=mean(x),b=mean(y),scale=sd(x)*sd(y);
  return scale?mean(x.map((v,i)=>(v-a)*(y[i]-b)))/scale:0;
}
function read(){
  const db=new (require('node:sqlite').DatabaseSync)(path.join(__dirname,'../data/local/research.sqlite'),{readOnly:true});
  try{
    const rows=db.prepare("SELECT period,close_date,equity_pct AS eq,gold_pct AS gold,gilt_pct AS gilt,equity_vol AS vol FROM market WHERE period>='2008-01' ORDER BY period").all();
    const releases=db.prepare('SELECT released,december_yoy_pct AS value FROM cpi_release ORDER BY released').all();
    if(rows.length!==216)throw Error('Expected 216 aligned months');
    return {rows,releases};
  }finally{db.close();}
}
function validate(rows){
  rows.forEach((r,i)=>{
    const expected=new Date(Date.UTC(2008,i,1)).toISOString().slice(0,7);
    if(r.period!==expected||r.close_date.slice(0,7)!==r.period||
      ![r.eq,r.gold,r.gilt,r.vol].every(Number.isFinite)||r.vol<=0||Math.min(r.eq,r.gold,r.gilt)<=-100)
      throw Error('Invalid monthly panel at '+expected);
  });
}
function diagnostic(x){
  const m=mean(x),s=sd(x),z=x.map(v=>(v-m)/s);
  const lag=a=>corr(a.slice(1),a.slice(0,-1));
  // Unaugmented Dickey-Fuller slope t statistic with an intercept. Descriptive only.
  const prev=x.slice(0,-1),delta=x.slice(1).map((v,i)=>v-prev[i]);
  const slope=corr(prev,delta)*sd(delta)/sd(prev),intercept=mean(delta)-slope*mean(prev);
  const rss=sum(delta.map((v,i)=>(v-intercept-slope*prev[i])**2));
  const df=slope/Math.sqrt(rss/(delta.length-2)/prev.length/sd(prev)**2);
  const cusum=z.reduce((a,v,i)=>{a.push((a[i-1]||0)+v);return a;},[]);
  const peak=Math.max(...cusum.map(Math.abs));
  return {mean:m,sd:s,skew:mean(z.map(v=>v**3)),kurt:mean(z.map(v=>v**4))-3,
    lag:lag(x),squared:lag(z.map(v=>v*v)),df,shift:peak/Math.sqrt(x.length),at:cusum.findIndex(v=>Math.abs(v)===peak)};
}
function tail(x){
  const losses=x.map(v=>-v).sort((a,b)=>b-a);
  const mass=x.length/20,n=Math.floor(mass);
  return {var95:losses[n],es95:(sum(losses.slice(0,n))+(mass-n)*losses[n])/mass};
}
function risk(rows){
  validate(rows);
  const train=rows.slice(0,120),test=rows.slice(120);
  const weights=[.6,.2,.2],mix=r=>dot(weights,[r.eq,r.gold,r.gilt]);
  const analyses=['eq','gold','gilt','mix'].map((key,i)=>{
    const f=key==='mix'?mix:r=>r[key];
    const history=train.map(f),stats=diagnostic(history);
    const checks=test.map(r=>{
      const {var95,es95}=tail(history),loss=-f(r);
      history.push(f(r));
      return {date:r.period,var95,es95,loss,breach:loss>var95};
    });
    const failed=checks.filter(r=>r.breach);
    return {name:['Equity','Gold ETF','Gilt fund','60 / 20 / 20'][i],...stats,month:train[stats.at].period,
      ...tail(train.map(f)),checks,count:failed.length,loss:failed.length?mean(failed.map(r=>r.loss)):null};
  });
  const correlations=train.slice(23).map((r,i)=>{
    const sample=train.slice(i,i+24),eq=sample.map(x=>x.eq);
    return {date:r.period,gold:corr(eq,sample.map(x=>x.gold)),gilt:corr(eq,sample.map(x=>x.gilt))};
  });
  const spend=seq=>{
    let cash=100,first=null;
    for(const [j,r] of seq.entries()){
      cash*=1+mix(r)/100;
      if(cash<1)first??=j+1;
      cash=Math.max(0,cash-1);
    }
    return {cash,first};
  };
  return {analyses,correlations,concentration:dot(weights,weights),forward:spend(train),reverse:spend([...train].reverse())};
}
const names=['Last volatility','3m volatility','12m volatility','1m return','3m return','12m return',
  'Drawdown depth','Gold 12m','Gilt 12m','Equity–gold correlation','Equity–gilt correlation','Positive assets','Released CPI','CPI available'];
function features(rows,releases){
  validate(rows);
  return rows.slice(12).map((r,i)=>{
    const history=rows.slice(i,i+12),end=history.at(-1);
    const eq=history.map(x=>x.eq),seq=history.map(x=>Math.log(x.vol));
    const growth=x=>100*(x.reduce((v,n)=>v*(1+n/100),1)-1);
    const cpi=releases.filter(v=>v.released<=end.close_date).at(-1);
    let wealth=1,peak=1;
    for(const v of eq){wealth*=1+v/100;peak=Math.max(peak,wealth);}
    const x=[seq.at(-1),mean(seq.slice(-3)),mean(seq),end.eq,growth(eq.slice(-3)),growth(eq),
      100*(1-wealth/peak),...['gold','gilt'].map(k=>growth(history.map(v=>v[k]))),
      ...['gold','gilt'].map(k=>corr(eq,history.map(v=>v[k]))),[end.eq,end.gold,end.gilt].filter(v=>v>0).length,
      cpi?.value??0,cpi?1:0];
    return {month:r.period,through:end.close_date,released:cpi?.released??'',seq,x,y:Math.log(r.vol),actual:r.vol};
  });
}
module.exports={read,mean,sd,dot,sum,corr,tail,risk,features,names};
