/* A calendar-aligned comparison of pay, cash needs, two goals and retirement. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const L=node?require('./engine'):root.Lab,H=node?require('./household'):root.Household;
  const I=node?require('./income'):root.LakshyaIncome;
  const defaults=Object.freeze({age:35,retire:60,end:90,opening:1000000,saving:8000,spend:30000,pension:0,
    earlier:3,longer:5,boost:3000,raise:0,lost:0,duration:0,priceYear:5,inflation:0,
    homeYear:4,down:0,mortgage:0,term:15,medicalYear:10,medical:0});
  const limits={age:[18,84],retire:[19,85],end:[20,100],opening:[0,1e9],saving:[0,1e7],spend:[1,1e7],
    pension:[0,1e7],earlier:[0,30],longer:[0,30],boost:[0,1e7],raise:[-25,25],lost:[0,480],duration:[0,480],
    priceYear:[1,80],inflation:[-25,25],homeYear:[1,40],down:[0,1e9],mortgage:[0,1e7],term:[1,40],
    medicalYear:[1,80],medical:[0,1e9]};
  function validate(c,h){
    for(const [key,[lo,hi]] of Object.entries(limits)){
      const v=c[key];
      if(!Number.isFinite(v)||v<lo||v>hi||(!['raise','inflation'].includes(key)&&!Number.isInteger(v)))
        throw Error('Check '+key+' ('+lo+' to '+hi+').');
    }
    const work=c.retire-c.age-c.earlier,total=c.end+c.longer-c.age;
    if(c.end<=c.retire||c.retire-c.age>40||work<1||c.end+c.longer>100||total-work>40)
      throw Error('Use 1–40 working years and 1–40 retired years in both cases, ending by age 100.');
    if(c.duration&&(!c.lost||c.lost+c.duration-1>work*12))throw Error('Place the whole pay interruption before the earlier retirement.');
    if(c.down||c.mortgage){
      if(c.homeYear>work)throw Error('Choose a home purchase year while still working.');
      if(c.mortgage&&c.homeYear-1+c.term>total)throw Error('Finish the home loan within the changed horizon.');
    }
    if(c.medical&&c.medicalYear>total)throw Error('Choose a medical bill within the changed horizon.');
    if(c.inflation&&c.priceYear>=total)throw Error('Choose an inflation change before the final year.');
    if(h.raise+c.raise<0||h.raise+c.raise>25||h.rise+c.inflation<0||h.rise+c.inflation>25)
      throw Error('Resulting annual pay and cost growth must be from 0% to 25%.');
  }
  function paths(data,p,n){
    const series=L.history(data,p,true);
    const first=L.sample(series,p,n,L.seed),second=L.sample(series,p,n,I.seed);
    const overrides=new Map();
    return first.map((a,i)=>a.concat(second[i]).map((year,j)=>{
      const crash=p.crash&&j+1===Math.max(1,p.years-1);
      if(!crash&&j>=p.flat)return year;
      if(!overrides.has(year))overrides.set(year,{});
      const group=overrides.get(year),type=crash?'crash':'flat';
      if(!group[type])group[type]={gilt:year.gilt,equity:Array.from({length:12},(_,m)=>crash&&!m?-p.crash:0)};
      return group[type];
    }));
  }
  function timeline(c,h,p,second,first,fd,changed){
    const work=c.retire-c.age-(changed?c.earlier:0),total=c.end-c.age+(changed?c.longer:0);
    if(h.off&&h.loss>work*12)throw Error('Move the Family income pause before retirement in both cases.');
    const salaryGrowth=h.raise+(changed?c.raise:0);
    const schedule=L.familySchedule(p,second,first);
    const plan=Array.from({length:work},(_,i)=>schedule[i]||{one:0,two:0,activeMonths:0});
    let price=1;
    const bills=[],events=[],later=[];
    const homeMonth=(c.homeYear-1)*12;
    for(let t=0;t<total*12;t++){
      const y=Math.floor(t/12);
      if(t&&t%12===0)price*=1+(h.rise+(changed&&y>=c.priceYear?c.inflation:0))/100;
      const medical=changed&&t===(c.medicalYear-1)*12?c.medical:0;
      const mortgage=changed&&t>=homeMonth&&t<homeMonth+c.term*12?c.mortgage:0;
      const home=mortgage+(changed&&t===homeMonth?c.down:0);
      if(t<work*12)events.push({price,medical,home,mortgage,
        noPay:changed&&c.duration>0&&t+1>=c.lost&&t+1<c.lost+c.duration,
        saving:(c.saving+(changed?c.boost:0))*(1+salaryGrowth/100)**y});
      else later.push({month:t+1,age:c.age+y,regular:c.spend*price,home,medical});
    }
    const ledger=H.ledger({...h,raise:salaryGrowth},plan,fd,events);
    if(fd){
      const last=(fd.access?.closed||fd.last.date).slice(0,7);
      if(last>ledger.rows.at(-1).date)throw Error('The linked deposit must finish before retirement in both cases. Review the Family link.');
    }
    let arrears=ledger.arrears;
    later.forEach(r=>{
      const loan=H.totals(ledger.loans,r.month-1).payment+arrears;arrears=0;
      const due=r.regular+r.home+r.medical+loan;
      bills.push(due);Object.assign(r,{loan,due});
    });
    return {ledger,bills,work,total,later};
  }
  function evaluate(s,c,p,second,draws){
    const {work,total,ledger,bills}=s,n=draws.length;
    const run=(config,key,balances)=>{
      const payments=Array.from({length:config.years*12},(_,i)=>ledger.rows[i]?.[key]??0);
      const outcomes=[];
      L.run({...config,crash:0,flat:0},draws,false,null,1,{payments,outcomes,balances});
      return outcomes;
    };
    const a=run(p,'one'),b=run({...p,...second,expense:0,stop:0},'two');
    const funds=[];
    run({...p,years:work,saved:c.opening,expense:0,stop:0,equity:60,defensive:'gilt',glide:false},'retirement',funds);
    const sweep=c.sweep?Math.max(0,ledger.cash-ledger.rows.at(-1).floor):0;
    const retired=[],opening=funds.map(cash=>({cash:cash+sweep,annuity:0}));
    const income=I.run({...I.defaults.retire,age:c.age+work,end:c.age+total,spend:c.spend,pension:c.pension,fee:p.fee},
      draws.map(d=>d.slice(work,total)),opening,{trace:false,bills,outcomes:retired});
    const joint=a.map((v,i)=>v&&b[i]);
    const met=joint.map((v,i)=>v&&retired[i]&&!ledger.firstGap);
    const count=v=>v.filter(Boolean).length/n;
    return {...s,n,met,sweep,goals:count(joint),one:count(a),two:count(b),coverage:income.share,
      opening:income.opening.mid,low:income.opening.low,final:income.final.mid,miss:income.firstMiss,
      complete:count(met),saved:ledger.rows.reduce((sum,r)=>sum+r.retirement,0)};
  }
  function compare(data,c,h,p,second,first,fd=null,n=L.paths){
    validate(c,h);L.validate(p);
    if(!Number.isInteger(first)||first<0||first>p.sip||!Number.isInteger(second.years)||second.years<1||second.years>40)
      throw Error('Check both goals and their split in Family.');
    const plans=[false,true].map(change=>timeline(c,h,p,second,first,fd,change));
    const draws=paths(data,p,n);
    const [base,change]=plans.map(s=>evaluate(s,c,p,second,draws));
    const gained=change.met.filter((v,i)=>v&&!base.met[i]).length;
    const lost=base.met.filter((v,i)=>v&&!change.met[i]).length;
    return {base,change,gained,lost};
  }
  const api={defaults,limits,compare,timeline,paths};
  if(node)module.exports=api;else root.Life=api;
})(globalThis);
