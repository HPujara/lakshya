'use strict';
const RiskDesk=(()=>{
  const labels={vol21:'One-month volatility',vol63:'Three-month volatility',vol126:'Six-month volatility',vol252:'Annual volatility',
    downside:'Downside deviation',momentum21:'One-month return',momentum63:'Three-month return',momentum126:'Six-month return',
    momentum252:'Annual return',drawdown:'Current drawdown',worst252:'Prior maximum drawdown',daysFromPeak:'Days since peak',
    age:'Fund history length',tail:'Worst trading day',equity:'Equity category',hybrid:'Hybrid category'};
  let initialized=false;
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  function init(){
    const bundle=globalThis.LAKSHYA_FUNDS;
    if(!bundle){
      $('fundNotice').textContent='Risk snapshot missing. Run the daily NAV training build to enable this section.';
      return;
    }
    const {funds,results:r}=bundle;
    function refresh(){
      const q=$('fundSearch').value.toLowerCase().trim();
      const matches=funds.filter(x=>x.group===$('fundKind').value&&(x.name.toLowerCase().includes(q)||x.code.includes(q)));
      $('fundSelect').replaceChildren(...matches.map(x=>new Option(x.code+' · '+x.name,x.code)));
      $('fundNotice').textContent=matches.length?'':'No matching scheme in this category.';
      show();
    }
    function show(){
      const f=funds.find(x=>x.code===$('fundSelect').value);
      const out=$('fundDetail');
      out.replaceChildren();
      if(!f)return;
      const vals=funds.filter(x=>x.group===f.group).map(x=>x.q);
      const count=Array(30).fill(0),max=Math.max(.4,...vals)*1.01;
      const bin=v=>Math.min(29,Math.floor(30*v/max));
      for(const x of vals)count[bin(x)]++;
      const peak=Math.max(...count);
      const path=count.map((v,i)=>'<rect x="'+(i*18+1)+'" y="'+(130-110*v/peak)+'" width="15" height="'+(110*v/peak)+'" rx="2" fill="'+(i===bin(f.q)?'#ffc378':'#72c6ac')+'"/>').join('');
      const factors=Object.entries(f.factors).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
      const points=x=>(x>=0?'+':'−')+Math.abs(x*100).toFixed(2)+' pp';
      const lines=factors.map(([k,v])=>'<div class="factorLine"><span>'+labels[k]+'</span><b class="'+(v>0?'rise':'')+'">'+points(v)+'</b></div>');
      out.innerHTML='<div class="v5grid"><article class="v5hero"><div class="eyebrow">12-month drawdown · 90th percentile</div>'+
        '<div class="v5number">'+pct(f.q)+'</div><h2>'+escape(f.name)+'</h2><p>Scheme '+f.code+' · Last NAV '+f.day+'</p>'+
        '<svg viewBox="0 0 540 138" role="img" aria-label="Distribution of model estimates across '+vals.length+' schemes in this category. The highlighted bar contains the selected fund.">'+path+
        '<path d="M0 131H540" stroke="#80b3a7"/></svg><div class="between"><span>0%</span><span>'+vals.length+' scheme estimates</span><span>'+pct(max)+'</span></div>'+
        '<button id="askScheme" class="sub">Ask about this estimate →</button></article>'+
        '<article class="v5explain"><div class="eyebrow">TreeSHAP · Model explanation</div><h2>What moved the estimate?</h2>'+
        '<p>Starting value '+pct(f.base)+'. Each contribution moves the forecast in percentage points.</p>'+lines.slice(0,5).join('')+
        '<details><summary>All remaining contributions</summary>'+lines.slice(5).join('')+'</details>'+
        '<p>These explain the model’s output. They cannot establish what causes a loss.</p></article></div>'+
        '<aside class="v5alert"><b>Losses can exceed this estimate.</b> Across all test windows the model covered '+pct(r.all.LightGBM.coverage)+
        ' of observed declines against a 90% target. Coverage fell to '+pct(r.shocks.covid.LightGBM.coverage)+' in the COVID stress window. This research estimate does not change your portfolio.</aside>';
      $('askScheme').onclick=()=>{setQuestion('What is the drawdown risk of fund '+f.code+'?');switchTo('ask');};
    }
    function scores(){
      const key=$('fundWindow').value,group=r.shocks[key]||r[key];
      const ordered=Object.entries(group).sort((a,b)=>a[1].pinball-b[1].pinball);
      $('fundScores').innerHTML='<p>'+number.format(group.LightGBM.n)+' fund-month checks. Coverage should be close to 90%. Lower pinball loss is better. Excess is the average miss when the estimate was breached.</p>'+
        table(['Method','Coverage','Pinball loss','Excess'],ordered.map(([k,v])=>[k==='LightGBM'?'<b>'+k+'</b>':k,pct(v.coverage),v.pinball.toFixed(5),pct(v.excess)]));
      $('fundScores').querySelector('.scroll').tabIndex=0;
    }
    $('fundMethods').innerHTML='<h2>Inside the experiment</h2><p>'+number.format(r.daily)+' archived daily records · '+r.schemes+
      ' schemes · '+number.format(r.labels)+' complete outcomes · '+number.format(r.incomplete)+' incomplete or interrupted outcomes excluded. The estimates cover '+r.current+
      ' schemes with eligible November 2026 history. The sample includes terminated and merged schemes. It does not represent the full market.</p>'+
      '<details><summary>Timing, categories and scenario tests</summary><p>Use month-end origins, then measure the largest peak-to-trough fall including the starting NAV and the next twelve calendar months. Only labels ending before each test window enter training. Windows overlap and funds share exposures. Archive categories may reflect later changes.</p>'+
      table(['Category','Checks','Coverage','Pinball loss'],Object.entries(r.categories).map(([k,v])=>[({D:'Debt',H:'Hybrid',E:'Equity'})[k],v.LightGBM.n,pct(v.LightGBM.coverage),v.LightGBM.pinball.toFixed(5)]))+
      '<p>The planner retains the historical block bootstrap. Over eight withheld years the bootstrap scored '+r.scenario.bootstrap[1].toFixed(4)+' for drawdown CRPS compared with '+r.scenario.switching[1].toFixed(4)+' for regime switching. Lower is better.</p></details>';
    $('fundKind').onchange=()=>{$('fundSearch').value='';refresh();};
    $('fundSelect').onchange=show;$('fundSearch').oninput=refresh;
    $('fundWindow').onchange=scores;refresh();scores();
  }
  function setQuestion(q){$('question').value=q;$('askAnswer').replaceChildren();}
  function setupAssistant(){
    const form=$('questionForm'),out=$('askAnswer');
    const onServer=['http:','https:'].includes(location.protocol)&&['127.0.0.1','localhost'].includes(location.hostname);
    $('askMode').options[1].disabled=!onServer;
    for(const s of ['Retire at 50 instead of 60','Reach ₹25 lakh in 12 years','Stress test a 30% crash']){
      const b=document.createElement('button');b.className='sub';b.textContent=s;b.onclick=()=>setQuestion(s);$('askExamples').append(b);
    }
    let serial=0;
    form.oninput=()=>{serial++;out.replaceChildren();$('askSubmit').disabled=false;};
    form.onsubmit=async e=>{
      e.preventDefault();
      const id=++serial,question=$('question').value;
      $('askSubmit').disabled=true;out.textContent='Calculating…';
      try{
        let reply;
        if($('askMode').value==='ollama'&&onServer){
          const response=await fetch('/v1/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,mode:'ollama'})});
          if(!response.ok)throw Error('Local LLM unavailable. Select the offline planner or start the configured model.');
          reply=await response.json();
        }else{
          reply=FundAssistant.execute(FundAssistant.parse(question),data,globalThis.LAKSHYA_FUNDS);
          reply.source='Offline planner';
        }
        if(serial!==id)return;
        out.replaceChildren();
        const summary=document.createElement('h2');summary.textContent=reply.source+' / '+reply.tool;out.append(summary);
        for(const [k,v] of reply.facts){
          const line=document.createElement('div');line.className='factorLine';
          const key=document.createElement('span'),value=document.createElement('b');key.textContent=k;value.textContent=v;
          line.append(key,value);out.append(line);
        }
        for(const note of reply.notes){const p=document.createElement('p');p.textContent=note;out.append(p);}
      }catch(err){if(id===serial)out.textContent=err.message;}
      finally{if(id===serial)$('askSubmit').disabled=false;}
    };
  }
  function open(viewName){
    $('fundRisk').hidden=viewName!=='risk';$('askPage').hidden=viewName!=='ask';
    $('moreViews').open=false;
    if(!initialized){init();setupAssistant();initialized=true;}
  }
  return {open};
})();
