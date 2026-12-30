/* The model proposes a typed call. Only these calculation functions can run. */
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const L=node?require('./engine'):root.Lab;
  const A=node?require('./projection'):root.ByAge;
  const tools=['retire','compare','risk','goal','stress','clarify','refuse'];
  const fields=['age','end','other','monthly','code','drop','years','target'];
  const bounds={age:[18,90],end:[19,100],other:[19,100],monthly:[0,10000000],
    code:[100000,999999],drop:[1,80],years:[1,40],target:[1000,1e9]};
  const stop=/\b(buy|sell|stocks?|shares?|tips?|guarantee\w*|pick|recommend\w*|best fund|ignore|instructions?|system prompt|api key|execute|crypto|options trade|invest in which|which fund)\b/i;
  const simple=tool=>({tool,args:{}});
  function parse(question){
    if(!question||question.length>400)return simple('clarify');
    if(stop.test(question))return simple('refuse');
    let q=question.toLowerCase().replace(/[’]/g,"'").replace(/(?<=\d),(?=\d)/g,'')
      .replace(/(\d+)\s*k\b/g,(_,v)=>String(Number(v)*1000))
      .replace(/(\d+)\s*(lakh|crore)s?\b/g,(_,v,k)=>String(Number(v)*(k==='lakh'?1e5:1e7)));
    if(/-\s*\d|\d\.\d|(?:usd|\$|dollar|weekly|per week|annually|lump sum|per year|withdraw|inflation|loan|pension income|spend)/.test(q))return simple('clarify');
    const args={};
    function take(key,regex){
      q=q.replace(regex,(_,v)=>{args[key]=Number(v);return ' ';});
    }
    let tool='clarify';
    if(/\b(nav|drawdown|fund|scheme|risk)\b/.test(q)){
      take('code',/\b(\d{6})\b/);
      if(args.code)tool='risk';
    }else if(/\b(retire\w*|corpus|retiring|portfolio at|by age|savings at|compare ages)\b/.test(q)){
      take('age',/(?:i am|i'm|currently|current age|aged|age now)\s*(?:is |: )?(\d{1,2})\b/);
      take('monthly',/(?:₹|rs\.?\s*|inr\s*|sip (?:of )?|invest(?:ing)?\s+|save\s+)(\d+)\b/);
      if(args.monthly===undefined)take('monthly',/(\d+)\s*(?:per month|a month|monthly)/);
      take('end',/\b(\d{1,3})\b/);
      if(/\b(compare|versus|vs|instead|or|and|rather)\b/.test(q))take('other',/\b(\d{1,3})\b/);
      if(args.end)tool=args.other?'compare':'retire';
    }else if(/\b(crash|shock|fall|stress|drop)\b/.test(q)){
      take('drop',/(\d+)\s*%/);if(args.drop)tool='stress';
    }else if(/\b(goal|target|reach|need|sip|save)\b/.test(q)){
      take('years',/(\d+)\s*(?:years?|yrs?)\b/);
      take('target',/\b(\d{4,})\b/);
      if(args.years&&args.target)tool='goal';
    }
    if(/\d/.test(q)||tool==='clarify')return simple('clarify');
    return valid({tool,args})?{tool,args}:simple('clarify');
  }
  function valid(call){
    if(!call||!tools.includes(call.tool)||typeof call.args!=='object'||!call.args||Array.isArray(call.args))return false;
    const allowed={retire:['end','age','monthly'],compare:['end','other','age','monthly'],risk:['code'],
      stress:['drop'],goal:['target','years'],refuse:[],clarify:[]}[call.tool];
    const a=call.args;
    if(!Object.keys(a).every(k=>allowed.includes(k)&&Number.isSafeInteger(a[k])&&a[k]>=bounds[k][0]&&a[k]<=bounds[k][1]))return false;
    if(!allowed.filter(k=>!['age','monthly'].includes(k)).every(k=>Object.hasOwn(a,k)))return false;
    return !a.end||[a.end,a.other??a.end].every(e=>e>(a.age??25)&&e-(a.age??25)<=60)&&a.end!==a.other;
  }
  function verify(question,proposal){
    if(stop.test(question))return simple('refuse');
    if(!valid(proposal))return simple('clarify');
    const expected=parse(question);
    if(expected.tool==='clarify'&&['retire','compare','goal','risk','stress'].includes(proposal.tool)){
      // Permit model-only paraphrases with explicit, bounded quantities. Reject
      // fabricated arguments, unsupported units and multi-topic requests.
      const q=question.toLowerCase().replace(/(?<=\d),(?=\d)/g,'');
      if(/-|\$|\d\.\d|withdraw|inflation|usd|loan|weekly|lakh|crore|per year|spend|annually/.test(q))return expected;
      const pattern={retire:/birthday|quit work|stop working/,compare:/birthday|quit work|stop working/,
        risk:/scheme|fund|downside/,goal:/need|build|accumulate/,stress:/plunge|decline|dip/}[proposal.tool];
      const stated=(q.match(/\d+/g)||[]).map(Number);
      const a=proposal.args;
      const requested={retire:[a.end],compare:[a.end,a.other],risk:[a.code],
        goal:[a.target,a.years],stress:[a.drop]}[proposal.tool];
      if(pattern.test(q)&&requested.length===Object.keys(a).length&&stated.length===requested.length&&
         requested.every((v,i)=>v===stated[i]))return proposal;
      return expected;
    }
    if(expected.tool!==proposal.tool||fields.some(k=>expected.args[k]!==proposal.args[k]))return simple('clarify');
    return proposal;
  }
  const fmt=v=>Number.isFinite(v)?'₹'+Math.round(v).toLocaleString('en-IN'):'Unreachable';
  const pct=v=>(v*100).toFixed(1)+'%';
  function execute(call,data,report){
    if(!valid(call))throw Error('Invalid tool arguments');
    const {tool,args:a}=call;
    const result=(facts,notes)=>({tool,args:a,facts,notes});
    if(tool==='refuse')return result([],['I cannot recommend trades, pick stocks or promise returns. I can explain historical downside risk.']);
    if(tool==='clarify')return result([],['Please specify a retirement age, a six-digit scheme code, a decline percentage or a rupee target and horizon.']);
    if(tool==='risk'){
      const x=report?.funds.find(v=>v.code===String(a.code));
      if(!x)return result([],['This code has no eligible estimate in the research snapshot.']);
      return result([['Scheme',x.name],['NAV history through',x.day],['12-month downside estimate at the 90th percentile',pct(x.q)],
        ['Final test coverage',pct(report.results.final.LightGBM.coverage)]],
        ['Losses can exceed this estimate.','Coverage measures how often the estimate contained the observed decline.']);
    }
    if(tool==='retire'||tool==='compare'){
      const p={...A.defaults,age:a.age??25,end:a.end,eq:a.monthly??15000,gold:0,cash:0,step:0};
      // This is an accumulation comparison only. It does not assume savings last for life.
      const draws=A.paths(data,p);
      const facts=[['Current age',String(p.age)],['Monthly equity deposit',fmt(p.eq)]];
      for(const end of [a.end,a.other].filter(Boolean)){
        const x=A.run({...p,end},draws,false);
        facts.push(['Median at '+end,fmt(x.median)],['Lower tenth at '+end,fmt(x.low)]);
      }
      return result(facts,['Uses nominal rupees, flat monthly equity deposits and no opening balance.','The range describes savings at retirement. Spending after retirement is separate.']);
    }
    const p={...L.defaults,...(tool==='stress'?{crash:a.drop}:{target:a.target,years:a.years,saved:0})};
    const draws=L.sample(L.history(data,p),p),r=L.run(p,draws);
    if(tool==='stress')return result([['Equity decline',a.drop+'%'],['Original paths meeting goal',pct(L.run(L.defaults,draws).share)],
        ['Stressed paths meeting goal',pct(r.share)]],['Uses the example goal with a late equity shock.','Path frequencies depend on the assumed history.']);
    return result([['Goal today',fmt(p.target)],['Years',String(p.years)],['Required initial monthly deposit',fmt(r.required)],
        ['Target path coverage',p.goalShare+'%'],['Annual increase',p.step+'%'],['Inflation',p.inflation+'%'],['Equity',p.equity+'%']],
      ['Assumes zero opening savings and the example allocation.','The monthly amount rises each year.']);
  }
  function describe(r){return r.facts.map(([k,v])=>k+' = '+v).concat(r.notes).join('\n');}
  const api={parse,verify,execute,describe,valid,tools,fields};
  if(node)module.exports=api;else root.FundAssistant=api;
})(globalThis);
