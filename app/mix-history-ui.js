'use strict';
function initMixHistory(draw){
  const el=k=>$('mixPast-'+k);
  const fields=Object.keys(MixHistory.defaults);
  for(const [k,name] of Object.entries(data.references.indices.labels))el('eq').add(new Option(name,k));
  for(const [k,name] of Object.entries(data.benchmarks.labels))el('bond').add(new Option(name,k));
  el('bond').add(new Option('SBI Gilt Fund','gilt'));
  historyWindow(data.references.history.points,el('from'),el('to'));
  function reset(){for(const k of fields)el(k).value=MixHistory.defaults[k];}
  reset();
  el('reset').onclick=()=>{reset();draw();};
  for(const k of fields){
    const input=el(k);
    input[input.tagName==='SELECT'?'onchange':'oninput']=draw;
  }
  const money=v=>'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const pct=v=>v.toFixed(2)+'%';
  return function(){
    limitWindow(el('from'),el('to'));
    const c=Object.fromEntries(fields.map(k=>[k,typeof MixHistory.defaults[k]==='number'?
      (el(k).value===''?NaN:Number(el(k).value)):el(k).value]));
    el('gold').textContent='—';
    const {plan,hold,names,csv}=MixHistory.replay(data,c);
    const {last,rows}=plan,other=hold.last;
    el('gold').textContent=(100-c.equity-c.debt)+'%';
    const diff=last.balance-other.balance;
    $('refSummary').textContent=rows.length+' months · '+money(last.paid)+' contributed · '+money(last.balance)+' after rebalancing · '+money(Math.abs(diff))+(Math.abs(diff)<.005?' difference':diff>0?' more than leaving holdings alone':' less than leaving holdings alone');
    const labels=['Rebalanced','No sales'];
    const stats=[['Closing balance',money(last.balance),money(other.balance)],
      ['Gain or loss',money(last.balance-last.paid),money(other.balance-other.paid)],
      ['In opening rupees',money(last.real),money(other.real)],
      ['Real gain or loss',money(last.real-last.realPaid),money(other.real-other.realPaid)],
      ['Time-weighted return',pct(plan.returnPct),pct(hold.returnPct)],
      ['Worst drawdown',pct(plan.drawdown),pct(hold.drawdown)]];
    const breakdown=names.map((name,j)=>[name,[c.equity,c.debt,100-c.equity-c.debt][j]+'%',
      pct(100*last.holdings[j]/last.balance),money(last.holdings[j]),money(other.holdings[j])]);
    $('refPanel').innerHTML='<div class="refColumns"><section><h3>Balance over time</h3>'+
      historyPlot([plan,hold].map(s=>[s.rows[0].deposit,...s.rows.map(r=>r.balance)]),labels,rows[0].previous,last.date)+
      '<p>'+plan.resets+' scheduled resets · '+money(plan.traded)+' moved · '+money(plan.charges)+' in costs.</p>'+
      '</section><section><h3>Same deposits, two approaches</h3>'+table(['Measure',...labels],stats)+'</section></div>'+
      '<h3>Where the money ended up</h3>'+table(['Asset','Target','Closing weight','Rebalanced','No sales'],breakdown)+
      '<p>Both portfolios split new deposits by the target weights before each month’s return. Only the first restores those weights after each selected interval. The last close skips the reset. Costs apply once per rupee moved. No tax, spread or purchase charges are modelled.</p>'+
      '<details><summary>Monthly balances and costs</summary>'+table(['Close','Deposit','Moved','Cost','Rebalanced','No sales','Real balance'],
        rows.map((r,i)=>[r.date,money(r.deposit),money(r.moved),money(r.fee),money(r.balance),money(hold.rows[i].balance),money(r.real)]))+'</details>'+
      '<details><summary>How to read these results</summary><p>Opening rupees use the '+rows[0].previous.slice(0,7)+' all-India combined CPI as the base. Each deposit is converted at its own opening month’s CPI. Total deposits at opening prices were '+money(last.realPaid)+'. The CPI snapshot dates to '+data.priceIndex.vintage+'. December 2025 is provisional.</p>'+
      '<p>The return compounds the investment change each month after removing the effect of deposits. Drawdown is the largest decline from an earlier peak on that same series. Monthly additions rise every 12 deposits. Index figures are rounded, gilt NAV includes fund expenses and gold uses exchange price changes. This short historical replay is excluded from forecasts.</p></details>';
    $('refExport').onclick=()=>saveCSV(csv,'lakshya-mix-'+c.from+'-'+c.to+'.csv');
  };
}
