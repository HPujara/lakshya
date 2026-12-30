/* One calculation engine for the file-based UI and Node tests. All rates are percentage points. */
(function (root) {
  'use strict';
  const paths = 4000;
  const seed = 420061;
  const defaults = Object.freeze({
    target: 2500000, saved: 200000, sip: 13000, years: 12, step: 5, inflation: 6,
    equity: 60, fixed: 6, fee: 0.5, goalShare: 85, glide: false,
    defensive: 'fixed', history: 'full', block: 2, stop: 0, shockYear: 3, expense: 0,
    crash: 0, extraInflation: 0, delay: 0, flat: 0
  });
  const ranges = {
    target:[1000, 1e9],saved:[0,1e9],sip:[0,1e7],years:[1,40],step:[0,25],
    inflation:[0,20],equity:[0,100],fixed:[-5,20],fee:[0,5],goalShare:[1,99],
    block:[1,3],stop:[0,12],shockYear:[1,40],expense:[0,1e9],
    crash:[0,80],extraInflation:[0,10],delay:[0,40],flat:[0,40]
  };
  function validate(p) {
    for (const [k,[min,max]] of Object.entries(ranges)) {
      if (!Number.isFinite(p[k]) || p[k]<min || p[k]>max ||
         (!['step','inflation','fixed','fee','extraInflation'].includes(k) && !Number.isInteger(p[k])))
        throw new Error(k+' must be in '+min+'–'+max);
    }
    if (p.shockYear>p.years && (p.stop || p.expense)) throw new Error('Choose a shock year within the goal horizon.');
    if (!['fixed','gilt'].includes(p.defensive) || !['full','recent'].includes(p.history) || typeof p.glide!=='boolean') throw new Error('Invalid method.');
  }
  function random(s) {
    return () => {
      s = (Math.imul(1664525,s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function validYear(a) {
    return Array.isArray(a)&&a.length===12&&a.every(v=>Number.isFinite(v)&&v>-100);
  }
  function pairedYear(a) {
    return validYear(a?.equity)&&validYear(a?.gilt);
  }
  function history(data,p,matched=false) {
    if (!matched && p.defensive!=='gilt')return data.monthly;
    const start=data.gilt.start-data.start;
    if(start<0 || data.gilt.months.length!==data.monthly.length-start)throw new Error('Unaligned gilt history.');
    return data.gilt.months.map((gilt,y)=>({equity:data.monthly[start+y],gilt}));
  }
  function sample(data,p,n=paths,streamSeed=seed) {
    const values = p.history==='full' ? data : data.slice(-15);
    if (!Number.isInteger(n) || n<1 || values.length<p.block || values.some(x=>!pairedYear(x)&&(p.defensive==='gilt'||!(validYear(x)||(Number.isFinite(x)&&x>-100)))))
      throw new Error('Return sample is incomplete.');
    const rng = random(streamSeed);
    // A fixed-width random stream keeps matching paths aligned when extending a goal.
    return Array.from({length:n},()=>{
      const v = new Array(40);
      for (let j=0;j<40;j+=p.block) {
        const offset=Math.floor(rng()*(values.length-p.block+1));
        for (let b=0;b<p.block && j+b<40;b++) v[j+b]=values[offset+b];
      }
      return v;
    });
  }
  const order=(a,b)=>a-b;
  // Suppress only floating-point noise near an exact whole rupee or unit.
  function snap(x) {
    if (!Number.isFinite(x)) return x;
    const k=Math.round(x);
    return Math.abs(x-k)<=32*Number.EPSILON*Math.max(1,Math.abs(x)) ? k : x;
  }
  function quantile(sorted,q) {
    const x=(sorted.length-1)*q;
    const l=Math.floor(x);
    if (l===x) return sorted[l];
    return sorted[l]+(sorted[l+1]-sorted[l])*(x-l);
  }
  function weight(p,y) {
    if (!p.glide || p.years===1) return p.equity/100;
    const fraction=Math.min(1,(p.years-y)/Math.min(5,p.years-1));
    return Math.min(p.equity,20)/100+Math.max(p.equity-20,0)/100*fraction;
  }
  const scale=(p,y)=>Math.pow(1+(p.inflation+p.extraInflation)/100,y);
  // B = base + units * first monthly contribution. Keep the two coefficients
  // separate so reverse planning can solve for each path without numerical searches.
  function run(p,draws,trace=false,thresholds=null,crashAt=Math.max(1,p.years-1),options={}) {
    validate(p);
    const n=draws.length, years=p.years;
    const transfer=options.transfer,payments=options.payments;
    if(payments&&(transfer||thresholds||!Array.isArray(payments)||payments.length!==years*12||
      Array.from(payments).some(v=>!Number.isFinite(v)||v<0)))throw Error('Invalid dated contributions.');
    if(transfer&&(!Number.isInteger(transfer.after)||transfer.after<1||transfer.after>=years||
      !Number.isSafeInteger(transfer.budget)||transfer.budget<p.sip||transfer.budget>ranges.sip[1]))
      throw Error('Invalid contribution transfer.');
    if (!n) throw new Error('No scenarios.');
    const costs=Array.from({length:years+1},(_,y)=>p.target*scale(p,y));
    const target=snap(costs[years]);
    const bands=trace ? costs.map(()=>[]) : null;
    const finals=[], required=[], falls=[], maxWait=[], totals=[];
    let hits=0, missesCash=0, below=0, unpaid=0;
    const step=Array.from({length:years},(_,y)=>Math.pow(1+p.step/100,Math.max(0,y-p.delay)));
    // Cache annual and intra-year factors by return and allocation.
    const cache=step.map(()=>new Map());
    const zero=Array(12).fill(0),shock=[-p.crash,...zero.slice(1)];
    const observed=(row,i)=>i<0?null:p.crash&&i+1===crashAt?shock:i<p.flat?zero:(row[i]?.equity??row[i]);
    const weights=step.map((_,i)=>weight(p,i+1));
    for (const row of draws) {
      if (row.length<years) throw new Error('Short path.');
      let base=p.saved, units=0, floor=0, index=1, peak=1, dd=0, under=0, wait=0, need=0, unfunded=0;
      if (trace) bands[0].push(base);
      for (let i=0;i<years;i++) {
        const y=i+1, w=weights[i], event=y===p.shockYear;
        const crash=p.crash && y===crashAt;
        // Retain the sampled gilt sequence even when equity is overridden.
        const schedule=options.schedule?.(observed(row,i-1),observed(row,i));
        // Gilt returns can differ even when the equity stress override is identical.
        let bucket=cache[i];
        if(schedule){
          if(!bucket.has(schedule))bucket.set(schedule,new Map());
          bucket=bucket.get(schedule);
        }
        const key=p.defensive==='gilt'?row[i]:crash?'crash':i<p.flat?'flat':row[i];
        let factors=bucket.get(key);
        if(!factors){
          const equity=row[i]?.equity??row[i];
          const debt=p.defensive==='gilt'?row[i]?.gilt:null;
          if(p.defensive==='gilt'&&!pairedYear(row[i]))throw new Error('Missing paired gilt data.');
          const isMonthly=Array.isArray(equity);
          const fixed=(1+p.fixed/100)**(1/12), fee=(1-p.fee/100)**(1/12);
          const pause=event?p.stop:0;
          let growth=1, deposits=0, high=1, low=1, inside=0;
          for(let m=0;m<12;m++){
            let monthly;
            if(isMonthly){
              const r=crash?(m===0?-p.crash:0):i<p.flat?0:equity[m];
              const mix=schedule?Math.min(w,schedule[m]):w;
              monthly=(mix*(1+r/100)+(1-mix)*(debt?1+debt[m]/100:fixed))*fee;
            }else{
              const r=crash?-p.crash:i<p.flat?0:equity;
              monthly=((1+(w*r+(1-w)*p.fixed)/100)*(1-p.fee/100))**(1/12);
            }
            if(!Number.isFinite(monthly)||monthly<=0)throw new Error('Bad growth factor.');
            growth*=monthly;
            deposits=deposits*monthly+(payments?payments[i*12+m]:m>=pause?1:0);
            high=Math.max(high,growth);
            low=Math.min(low,growth);
            inside=Math.max(inside,1-growth/high);
          }
          factors={factor:growth, deposits, high, low, inside};
          bucket.set(key,factors);
        }
        const {factor,deposits,high,low,inside}=factors;
        base*=factor;
        unfunded*=factor;
        // Contributions arrive at month end, after any pause at the start of the year.
        const contribution=i<p.delay?0:step[i]*deposits;
        units*=factor;
        // Later deposits use the entire household budget, independent of the initial split.
        if(payments)base+=deposits;
        else if(transfer&&i>=transfer.after)base+=transfer.budget*contribution;
        else units+=contribution;
        if (event && p.expense) {
          base-=p.expense;
          floor=base>=0?0:units>0?-base/units:Infinity;
          need=Math.max(0,-snap(base+units*p.sip));
          if (need>0) { missesCash++; unpaid+=need; unfunded=need; }
        }
        dd=Math.max(dd,inside,1-index*low/peak);
        peak=Math.max(peak,index*high);
        index*=factor;
        under=index<peak*(1-1e-13)?under+1:0;
        wait=Math.max(wait,under);
        // An uncovered expense disqualifies the path even if a later surplus appears.
        if (trace) bands[y].push(Math.max(0,snap(base+units*p.sip+unfunded)));
      }
      const amount=Math.max(0,snap(base+units*p.sip+unfunded));
      const met=need===0 && amount+32*Number.EPSILON*target>=target;
      if(met)hits++;
      if(options.outcomes)options.outcomes.push(met);
      if(options.balances)options.balances.push(amount);
      if (index+32*Number.EPSILON*scale(p,years)<scale(p,years)) below++;
      finals.push(amount);
      falls.push(dd);
      maxWait.push(wait);
      totals.push(need===0?amount:0);
      required.push(Math.max(floor,snap(base)>=target?0:units>0?(target-base)/units:Infinity));
    }
    if (thresholds) for (const x of required) thresholds.push(Math.ceil(snap(x)));
    const sorted=arr=>arr.sort(order);
    [finals,required,falls,maxWait,totals].forEach(sorted);
    const worst=Math.ceil(n/10);
    const loss=totals.slice(0,worst).reduce((s,v)=>s+Math.max(0,target-v),0)/worst;
    const amountFor=share=>{
      const value=required[Math.ceil(share*n/100)-1];
      return Number.isFinite(value)?Math.ceil(snap(value)):Infinity;
    };
    const supported=totals[n-Math.ceil(p.goalShare*n/100)]/scale(p,years);
    return {n,hits,share:hits/n,target,loss,...(options.distribution?{finals}:{}),median:quantile(finals,.5),low:quantile(finals,.1),
      high:quantile(finals,.9),below:below/n,dd:quantile(falls,.9),wait:quantile(maxWait,.9),
      cashGap:missesCash/n,unpaid:unpaid/n,required:amountFor(p.goalShare),amountFor,supported,
      bands:bands?.map((a,y)=>{ sorted(a);return {y,target:costs[y],low:quantile(a,.1),
        mid:quantile(a,.5),high:quantile(a,.9)}; })};
  }
  function replay(p,history,start) {
    validate(p);
    const series=p.history==='recent'?history.slice(-15):history;
    if (p.years>series.length) return [];
    const first=start+history.length-series.length;
    return series.slice(0,series.length-p.years+1).map((_,i)=>{
      const result=run(p,[series.slice(i,i+p.years)]);
      return {start:first+i,end:first+i+p.years-1,amount:result.median,hit:result.hits,gap:result.cashGap};
    });
  }
  // With total budget B, each paired path succeeds on a closed interval [a, B-b].
  // Sweep the endpoints to find a whole-rupee split covering the most intervals.
  function split(a,b,budget,first) {
    if (!a.length || a.length!==b.length || !Number.isSafeInteger(budget) ||
      !Number.isSafeInteger(first) || first<0 || first>budget) throw new Error('Invalid family budget.');
    const events=new Map();
    let one=0,two=0,both=0;
    for (let i=0;i<a.length;i++){
      const left=a[i],right=budget-b[i];
      if (first>=left) one++;
      if (first<=right) two++;
      if (first>=left && first<=right) both++;
      if(left>right) continue;
      events.set(left,(events.get(left)||0)+1);
      events.set(right+1,(events.get(right+1)||0)-1);
    }
    let running=0,best=both,bestFirst=first;
    for (const key of Array.from(events.keys()).sort(order)){
      running+=events.get(key);
      if (running>best){best=running;bestFirst=key;}
    }
    return {one,two,both,best,bestFirst,n:a.length};
  }
  function family(p,second,draws,first,redirect=false) {
    validate(p);
    if(!Number.isSafeInteger(first)||first<0||first>p.sip)throw Error('Invalid initial split.');
    const a=[],b=[];
    // The original plan carries the household expense. Both goals share shocks
    // on the same dates, even if their deadlines differ.
    const crashYear=Math.max(1,p.years-1);
    const q={...p,target:second.target,saved:second.saved,years:second.years,
      stop:p.shockYear>second.years?0:p.stop,expense:0,sip:p.sip-first};
    const settings=(from,to)=>redirect&&from<to?{transfer:{after:from,budget:p.sip}}:{};
    run({...p,sip:first},draws,false,a,crashYear,settings(q.years,p.years));
    run(q,draws,false,b,crashYear,settings(p.years,q.years));
    return split(a,b,p.sip,first);
  }
  function familySchedule(p,second,first){
    const short=Math.min(p.years,second.years);
    const long=Math.max(p.years,second.years);
    return Array.from({length:long},(_,i)=>{
      const year=i+1;
      const activeMonths=i<p.delay?0:12-(p.shockYear===year?p.stop:0);
      const growth=(1+p.step/100)**Math.max(0,i-p.delay);
      const a=year<=p.years?first*growth:0;
      const b=year<=second.years?(p.sip-first)*growth:0;
      const released=year<=short?0:(p.years<second.years?first:p.sip-first)*growth;
      return {year,activeMonths,one:a,two:b,extra:released,
        redirectedOne:a+(year<=p.years?released:0),redirectedTwo:b+(year<=second.years?released:0)};
    });
  }
  const api={familySchedule,paths,seed,defaults,ranges,validate,random,history,sample,quantile,weight,scale,run,replay,split,family};
  if(typeof module!=='undefined') module.exports=api;
  else root.Lab=api;
})(globalThis);