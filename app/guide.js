/* Local question matching. Only the checked engine snapshot supplies figures. */
(function(root){
  'use strict';
  const topics={
    review:[
      ['balance','How much could I have?',/^(?:how much (?:could|will|might) i (?:save|have)|(?:my )?(?:savings|balance|median)|what is (?:the |my )?(?:median|balance)|explain (?:the |my )?(?:median|balance|result))$/],
      ['change','What changed?',/^(?:what changed|compare(?: (?:the |both )?(?:mixes|plans|scenarios))?|difference|what is the difference|why (?:is the trial (?:higher|lower)|did (?:the )?balance change))$/],
      ['today','What is it worth today?',/^(?:inflation|today|purchasing power|what is (?:it|that|this) worth today|(?:what is|explain) inflation|how does inflation (?:work|affect (?:me|my savings)))$/],
      ['range','Explain the range',/^(?:(?:explain |what is )?(?:the )?(?:range|risk|uncertainty|percentiles?|lower tenth|upper tenth))$/],
      ['paid','How much did I put in?',/^(?:how much did i (?:invest|put in|contribute)|(?:explain )?(?:deposits|contributions|paid in))$/],
      ['available','What is available?',/^(?:what is (?:available|locked|ppf)|(?:explain )?(?:ppf|locked ppf|available balance)|how much (?:is available|can i withdraw))$/],
      ['expense','What if I miss an expense?',/^(?:what if i miss an expense|expense|expense missed|(?:explain )?(?:the )?(?:shock|emergency expense|pause))$/],
      ['paths','How does it work?',/^(?:how does (?:it|this|the simulation) work|(?:explain )?(?:paths|simulation|sampling|method|assumptions)|what is a path)$/]
    ],
    adaptive:[
      ['gaps','Which goal has the largest gap?',/^(?:which goal has the largest gap|largest gap|biggest shortfall|explain (?:my )?shortfall)$/],
      ['strategy','What changed across strategies?',/^(?:what changed(?: across strategies)?|compare(?: strategies)?|compare the plans|explain the results)$/],
      ['reserve','How much is set aside?',/^(?:how much is set aside|reserve|tax|explain (?:the )?(?:reserve|tax))$/],
      ['cash','Why are bills unpaid?',/^(?:why are bills unpaid|cash|bills|unpaid bills|what about bills)$/]
    ],
    life:[
      ['complete','What counts as funded?',/^(?:what counts as funded|everything funded|what changed|compare(?: timelines)?|explain (?:the )?(?:result|difference|scenarios))$/],
      ['retire','Explain retirement coverage',/^(?:(?:explain |what is )?(?:the )?retirement(?: coverage| bills)?|how long does retirement last)$/],
      ['goals','Are both goals met?',/^(?:are both goals met|(?:explain )?(?:both )?goals|how often are both goals met)$/],
      ['switch','What are paired paths?',/^(?:what are paired paths|(?:explain )?(?:paired paths|switches|paths)|how many paths changed)$/]
    ]
  };
  const fmt=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
  const money=v=>'₹'+fmt.format(Math.round(v));
  const percent=v=>(v*100).toFixed(1)+'%';
  const fallback='I can explain the displayed calculations. Try a suggested question. I cannot recommend investments, predict returns or change inputs.';
  function answer(mode,z,index,question){
    if(!Object.hasOwn(topics,mode)||typeof question!=='string'||question.length>140)return fallback;
    let q=question.toLowerCase().trim().replace(/[?.!]$/,'').replace(/\s+/g,' ').replace(/^(please |can you )/,'').replace(/what['’]s /,'what is ');
    const at=q.match(/ (?:at|by) (?:age )?(\d{1,3})$/);
    if(at)q=q.slice(0,-at[0].length);
    const id=topics[mode].find(t=>t[2].test(q))?.[0];
    if(!id||!z||at&&!['change','balance','today','range','paid'].includes(id))return fallback;
    if(mode==='adaptive'){
      const [fixed,adaptive,glide]=z.policies;
      if(id==='strategy')return 'With the same monthly budget, fixed deposits met every goal on '+percent(fixed.hits/z.count)+
        ' of paths, adaptive deposits on '+percent(adaptive.hits/z.count)+' and the glide strategy on '+percent(glide.hits/z.count)+
        '. Relative to fixed deposits, the glide strategy gained '+glide.won+' successful paths and lost '+glide.lost+'.';
      if(id==='cash')return z.firstGap?'The first unpaid bill was in '+z.firstGap+'. Reallocating the money left for investments cannot cover that bill.':
        'The household budget covered the bills. A goal can still fall short when investments earn less than the plan assumed.';
      if(id==='reserve')return 'The glide strategy set aside '+money(glide.held)+' on average using '+z.tax+
        '% of positive gains at each deadline. Opening savings are treated as cost. This is a sensitivity check, not a tax calculation.';
      const g=glide.goals.reduce((a,b)=>a.gap>=b.gap?a:b);
      return g.gap>0?'Under the glide strategy, '+g.name+' had the largest average gap of '+money(g.gap)+
        ' across all paths. It reached its target on '+percent(g.hits/z.count)+' of paths.':'All goals finished funded on the sampled glide paths.';
    }
    if(mode==='life'){
      const {a,b,gained,lost}=z;
      if(id==='complete')return 'Both goals, working bills and every retirement payment must fit on the same path. The original timeline funded everything on '+percent(a.complete)+' of paths and the changed timeline on '+percent(b.complete)+'. '+(b.ledger.firstGap?'The changed budget first fell short in '+b.ledger.firstGap+'.':'These shares include all changes together.');
      if(id==='retire')return 'The retirement account covered every bill on '+percent(a.coverage)+' of original paths over '+(a.total-a.work)+' years and '+percent(b.coverage)+' of changed paths over '+(b.total-b.work)+' years. This measure looks only at bills after retirement.';
      if(id==='goals')return 'Both goals reached their deadlines fully funded on '+percent(a.goals)+' of original paths and '+percent(b.goals)+' of changed paths. Each goal uses its own actual contributions.';
      return 'The two timelines use identical market draws each month. Of '+fmt.format(a.n)+' paths, '+fmt.format(gained)+' became fully funded and '+fmt.format(lost)+' ceased to be fully funded. The rest kept the same funding status.';
    }
    const {plan:p,meta:m,baseline,trial}=z;
    const i=at?Number(at[1])-p.age:index;
    const a=baseline.years[i],b=trial.years[i],gap=z.delta[i];
    if(!a||!b||!gap)return 'Choose an age from '+p.age+' through '+p.end+' for this comparison.';
    const start='At age '+a.age+', ';
    switch(id){
      case 'balance':return start+'the current median is '+money(a.mid)+' and the trial median is '+money(b.mid)+' in future rupees before tax. A median is the middle balance when we sort the paths. It is only a scenario estimate.';
      case 'change':return start+'the trial median differs from the current median by '+money(gap.mid)+'. Cumulative deposits differ by '+money(gap.paid)+'. Both mixes face the same market draws. The difference includes changes in amounts invested and their growth.';
      case 'today':return start+'the trial median of '+money(b.mid)+' has the purchasing power of '+money(b.today)+' today. The current mix is worth '+money(a.today)+' today. We discount each amount for '+a.y+' years at '+Number(m.priceRise.toFixed(4))+'% annual inflation.';
      case 'range':return start+'the middle band of trial balances runs from '+money(b.low)+' to '+money(b.high)+'. The model uses the lower and upper tenth cutoffs. Outcomes can fall outside that range.';
      case 'paid':return start+'the current mix has received '+money(a.paid)+' and the trial '+money(b.paid)+', including opening savings. Market gains and withdrawals do not change this total.';
      case 'available':return 'At the final age of '+p.end+', the median available balance is '+money(baseline.available)+' for the current mix and '+money(trial.available)+' for the trial. '+(trial.locked?'The trial excludes locked Public Provident Fund (PPF) savings.':'The trial has no locked Public Provident Fund (PPF) savings at that age.');
      case 'expense':return 'The trial pauses flexible deposits for '+p.pause+' months. '+(p.expense?'The expense of '+money(p.expense)+' in year '+p.shock+' was not fully paid on '+percent(trial.missed)+' of trial paths.':'There is no one-off expense.')+' Change these assumptions in By age under Stress settings.';
      case 'paths':return 'A path is one possible market history. We sample '+fmt.format(m.paths)+' paths from '+m.start+'–'+m.end+' in blocks of '+m.block+(m.block===1?' year.':' years.')+' Both mixes reuse the same years. Repeating history adds no new market evidence.';
    }
    return fallback;
  }
  function mount(host,mode,z,index){
    const id=host.id+'Ask';
    host.hidden=false;
    host.innerHTML='<div><div class="eyebrow">Offline assistant</div><h2>Ask about these figures</h2><p class="footnote">Answers use the displayed model. Questions stay in this tab. Leave out personal details.</p></div>'+
      '<div><form autocomplete="off"><label for="'+id+'">'+(mode==='review'?'Ask about age '+z.baseline.years[index].age+' or name another age in your plan.':mode==='adaptive'?'Ask about shortfalls, the reserve or changes in funding.':'Ask about these two household timelines.')+'</label>'+
      '<div class="askLine"><input class="entry" type="text" maxlength="140" spellcheck="false" autocomplete="off" id="'+id+'" placeholder="'+topics[mode][0][1]+'"><button type="submit" class="primary">Ask</button></div></form>'+
      '<div class="prompts">'+topics[mode].map(t=>'<button type="button">'+t[1]+'</button>').join('')+'</div><div role="status"></div></div>';
    const input=host.querySelector('input'),out=host.querySelector('[role=status]');
    function show(q){out.textContent=answer(mode,z,index,q);input.value='';}
    host.querySelector('form').onsubmit=e=>{e.preventDefault();show(input.value);};
    for(const btn of host.querySelectorAll('.prompts button'))btn.onclick=()=>show(btn.textContent);
  }
  if(typeof module!=='undefined')module.exports={answer,topics,fallback};
  else root.ReviewGuide={mount,
    set:(z,i)=>mount(document.getElementById('reviewGuide'),'review',z,i),
    clear:()=>document.getElementById('reviewGuide').replaceChildren()};
})(globalThis);
