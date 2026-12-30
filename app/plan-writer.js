/* Text generation is limited to the facts of one paired simulation. */
(function(root){
  'use strict';
  // Each line is a small training corpus. Shared middle words let the word
  // model produce new continuations while retaining the order of fact slots.
  const topics={
    funding:[
      /goal|chance|success|meet|funded|compare|paths?|odds|result|summary/,
      ['Your original plan meets the goal in @base of paths.',
       'The starting mix meets the goal in @base of simulated paths.',
       'Your current allocation meets the goal in @base of the scenarios.'],
      ['At the same deposit the model mix reaches @trial.',
       'With contributions unchanged the model mix reaches @trial on those paths.',
       'For the same deposit the model mix reaches @trial in this comparison.']],
    risk:[
      /risk|loss|drawdown|volatility|equity|mix|allocation|safer|exposure/,
      ['The equity weight starts at @initial under the model.',
       'The model allocation starts at @initial in equity.',
       'The equity share starts at @initial for this trial.'],
      ['Your loss setting and reserves give a ceiling of @cap for equity.',
       'Your inputs and the downside estimate give a ceiling of @cap in equity.'],
      ['The simulated drawdown at the ninetieth percentile is @fall.',
       'The trial drawdown at the ninetieth percentile is @fall across paths.']],
    monthly:[
      /monthly|sip|contribut\w*|deposit\w*|budget|invest\w*|save|saving\w*|afford\w*|amount/,
      ['The starting deposit for @target coverage is @need in this model.',
       'The initial monthly amount for @target coverage is @need on these paths.'],
      ['Within your starting budget the trial uses @deposit per month initially.',
       'After applying your limit the trial uses @deposit as the first monthly amount.'],
      ['That deposit meets the goal in @fit of paths.',
       'That starting amount meets the goal in @fit of simulated paths.']],
    model:[
      /drift|accuracy|forecast|error|train\w*|mae|reliable|baseline|model/,
      ['The latest risk forecast is @forecast annualised.',
       'The estimated market risk forecast is @forecast on an annualised basis.'],
      ['The average absolute error was @mae points over @count windows.',
       'The historical mean absolute error was @mae percentage points across @count windows.'],
      ['The trailing benchmark had an error of @benchmark points on average.',
       'The simple baseline had an error of @benchmark percentage points on average.']]
  };
  function train(lines){
    const counts=new Map(),slots=s=>s.match(/@\w+/g)?.join(' ');
    for(const s of lines){
      const words=['^','^',...s.split(' '),'$'];
      for(let i=2;i<words.length;i++){
        const key=words.slice(i-2,i).join(' ');
        if(!counts.has(key))counts.set(key,[]);
        counts.get(key).push(words[i]);
      }
    }
    return rng=>{
      const words=['^','^'];
      for(let i=0;i<36;i++){
        const choices=counts.get(words.slice(-2).join(' '));
        const word=choices[Math.floor(rng()*choices.length)];
        if(word==='$')break;
        words.push(word);
      }
      const out=words.slice(2).join(' ');
      return out.endsWith('.')&&slots(out)===slots(lines[0])?out:lines[0];
    };
  }
  const models=Object.fromEntries(Object.entries(topics).map(([key,[, ...groups]])=>[key,groups.map(train)]));
  // Restrict the optional browser model to a sequence of verified clauses.
  // It never receives account values. Reject any out-of-grammar output.
  async function compose(api,query,groups){
    if(await api?.availability()!=='available')return null;
    const session=await api.create();
    try{
      const properties=Object.fromEntries(groups.map((g,i)=>['line'+i,{type:'string',enum:g}]));
      const keys=Object.keys(properties);
      const responseConstraint={type:'object',properties,required:keys,additionalProperties:false};
      const raw=await session.prompt('Compose an explanation for this question. Choose one sentence per line in order. Keep all @ placeholders. '+query,
        {responseConstraint});
      const reply=JSON.parse(raw);
      if(!keys.every((k,i)=>groups[i].includes(reply?.[k])))return null;
      return keys.map(k=>reply[k]);
    }finally{session.destroy();}
  }
  async function answer(question,facts,{api,rng=Math.random}={}){
    const query=String(question).slice(0,200).toLowerCase();
    const words=query.match(/[a-z]+/g)||[];
    const ranked=Object.keys(topics).map(key=>[key,words.filter(w=>new RegExp('^(?:'+topics[key][0].source+')$').test(w)).length])
      .sort((a,b)=>b[1]-a[1]);
    const [topic,hits]=ranked[0];
    if(!hits||/\b(buy|sell|guarantee\w*|stock\w*|crypto|tax|loan|advice)\b/.test(query))
      return {source:'Scope',text:'Ask about goal coverage, the monthly deposit, equity risk or forecast errors in this comparison.'};
    let lines;
    if(api){
      try{lines=await compose(api,query,topics[topic].slice(1));}catch{lines=null;}
    }
    const source=lines?'On-device browser model':'Local word model';
    const text=(lines||models[topic].map(generate=>generate(rng))).join(' ').replace(/@(\w+)/g,(_,k)=>{
      if(!Object.hasOwn(facts,k)||facts[k]==null)throw Error('Missing calculation.');
      return String(facts[k]);
    });
    return {source,text};
  }
  const api={answer,train};
  if(typeof module!=='undefined')module.exports=api;
  else root.PlanWriter=api;
})(globalThis);
