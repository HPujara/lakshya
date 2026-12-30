'use strict';
function riskPanel(){
  return box('<div class="riskTop"><div><small>MODEL LAB &nbsp; / &nbsp; GOAL</small>'+
    '<h2>What changes if I limit risk?</h2></div><button type="button" id="tryRisk" class="sub">Compare mixes</button></div>'+
    '<p class="muted">Try a monthly equity adjustment on the same 4,000 paths. Your original plan stays unchanged.</p>'+
    '<div class="riskInputs"><label>Loss tolerance (%)<input id="limitLoss" type="number" min="1" max="60" required value="10"></label>'+
    '<label>Reserve (months)<input id="reserveTime" type="number" min="0" max="24" required value="6"></label>'+
    '<label>Starting budget (₹/mo)<input id="limitCash" type="number" min="0" max="10000000" required value="'+p.sip+'"></label></div>'+
    '<div id="riskResult" aria-live="polite"></div>','riskPanel');
}
function initRisk(){
  const result=$('riskResult'),fields=['limitLoss','reserveTime','limitCash'].map($);
  fields.forEach(input=>input.oninput=()=>result.replaceChildren());
  $('tryRisk').onclick=()=>{
    result.replaceChildren();
    if(!fields.every(input=>input.reportValidity()))return;
    const model=globalThis.GOAL_VALIDATION?.risk;
    if(!model||model.hash!==data.sha256){
      result.textContent='Rebuild the local model to match the equity history.';return;
    }
    const [tolerance,reserve,budget]=fields.map(el=>el.valueAsNumber);
    const {trial,deposit,affordable,initial,ceiling}=RiskPlan.compare(model,p,draws,{tolerance,reserve,budget});
    const c=model.check,drift=c.alert||model.outside;
    const facts={base:pct(r.share),trial:pct(trial.share),initial:pct(initial),cap:pct(ceiling),fall:pct(trial.dd),
      target:p.goalShare+'%',need:Number.isFinite(trial.required)?rs(trial.required):'unreachable',
      deposit:rs(deposit),fit:pct(affordable.share),forecast:pct(model.forecast/100),
      mae:c.mae.toFixed(2),count:c.n,benchmark:c.baseline.toFixed(2)};
    const line=(label,equity,sip,out)=>[label,pct(equity),rs(sip),pct(out.share),pct(out.dd)];
    result.innerHTML=table(['Mix','First equity','Monthly start','Goal met','90th pct. drawdown'],[
      line('Original',p.equity/100,p.sip,r),line('Model',initial,p.sip,trial),line('Within budget',initial,deposit,affordable)])+
      '<p><strong>For '+facts.target+' of paths · '+rs(trial.required)+'</strong> '+(trial.required>budget?
        'The starting budget falls short. At '+facts.deposit+' the model reaches '+facts.fit+'.':
        'The monthly start fits your budget.')+' The budget applies to the first contribution. Later step-ups still apply.</p>'+
      '<p class="muted">The model estimates a '+pct(model.downside/100)+' equity drawdown from comparable periods. Your horizon, loss tolerance and reserve limit equity to '+facts.cap+'. A higher risk forecast or your taper can reduce it further. Losses can exceed your tolerance.</p>'+
      '<details><summary>Forecast &amp; drift · '+(drift?'Review flagged':'No alert')+' · December '+model.through+'</summary>'+
      '<p>Ridge regression estimates '+facts.forecast+' annualised risk over the next three months. It uses the full local equity history, even for a shorter simulation sample. The 20 nearest historical periods inform the initial cap. Reserve months are a setting, not a cash deduction.</p>'+
      '<p>Average absolute error over '+c.n+' overlapping windows was '+facts.mae+' percentage points vs '+facts.benchmark+' for trailing risk. The last 12 errors averaged '+c.recent.toFixed(2)+' vs '+c.reference.toFixed(2)+' earlier. Review if errors rise above 1.5× or an input exceeds three standard deviations. '+(model.outside?'Input flagged. ':'')+(c.alert?'Error flagged. ':'')+'Historical checks cannot establish future performance.</p></details>'+
      '<div class="riskAsk"><label for="riskQuery">Ask about this comparison</label>'+
      '<input type="text" maxlength="200" id="riskQuery" value="What monthly deposit fits my budget?">'+
      '<label class="tick"><input type="checkbox" id="riskDevice"> Use an installed browser AI model if available</label>'+
      '<button type="button" class="sub" id="riskExplain">Explain</button><p id="riskWords" role="status"></p>'+
      '<small>Local explanation · Ask about coverage, risk, deposits or model error. No downloads. Illustrations only.</small></div>';
    const button=$('riskExplain'),output=$('riskWords'),query=$('riskQuery');
    button.onclick=async()=>{
      const device=$('riskDevice').checked;
      button.disabled=true;
      output.textContent='Composing…';
      try{
        const reply=await PlanWriter.answer(query.value,facts,{api:device?globalThis.LanguageModel:null});
        output.textContent=reply.source+' · '+reply.text;
      }catch{output.textContent='Explanation unavailable. See the comparison above.';}
      finally{button.disabled=false;}
    };
    query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();button.click();}};
  };
}
