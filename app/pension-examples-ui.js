'use strict';
function showPensionRecords(){
  const section=$('pensionRecords'),annuity=view==='retire';
  section.hidden=!annuity&&view!=='products';
  const jump=$('pensionJump');
  jump.hidden=section.hidden;
  if(section.hidden)return;
  const key=annuity?'annuity':'tier',source=data.pensions[key];
  const title=annuity?'LIC annuity example':'NPS Tier I performance';
  jump.textContent=title+' ↓';
  jump.onclick=()=>{section.scrollIntoView();$('pensionHeading').focus({preventScroll:true});};
  $('pensionHeading').textContent=title;
  for(const pane of section.querySelectorAll('[data-pension]'))pane.hidden=pane.dataset.pension!==key;
  if(section.querySelector('[data-pension="'+key+'"]'))return;
  const pane=document.createElement('div');pane.dataset.pension=key;section.append(pane);
  const amount=(key,label,defaultValue,max)=>'<label>'+label+'<input type="number" class="entry" min="0" max="'+max+'" value="'+defaultValue+'" data-p="'+key+'"></label>';
  const el=k=>pane.querySelector('[data-p="'+k+'"]'),num=k=>el(k).valueAsNumber;
  const years=Array.from({length:10},(_,i)=>'<option value="'+(2016+i)+'">'+(2016+i)+'–'+(17+i)+'</option>').join('');
  const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
  const info=annuity?
    '<p>LIC Jeevan Akshay VII · 512N337V07 · ₹10 lakh excluding tax. This published example uses yearly payments in arrears and entry ages 60 and 55. The second life applies only to joint options. Set how many full policy years each person lives from purchase.</p>'+
    '<div class="extraInputs">'+amount('primary','Primary · completed years',20,60)+amount('secondary','Second life · completed years',26,60)+
    '<label>Inspect payments<select data-p="option">'+Object.entries(PensionExamples.names).map(([k,v])=>'<option value="'+k+'">'+k+' · '+v+'</option>').join('')+'</select></label></div>':
    '<p>Replay annual contributions using ten financial years of published Scheme E, C and G returns. Select the weights of a hypothetical blend. The rest goes to government securities.</p>'+
    '<div class="extraInputs"><label>First financial year<select data-p="from">'+years+'</select></label><label>Last financial year<select data-p="to">'+years+'</select></label>'+
    amount('initial','Opening amount (₹)',100000,1e9)+amount('annual','Each April (₹)',50000,1e9)+amount('equity','Equity (%)',50,100)+amount('corp','Corporate debt (%)',25,100)+'</div>';
  pane.innerHTML=info+'<p role="status"></p><div class="extraResult"></div><button class="export">Export illustration ↓</button>';
  const status=pane.querySelector('[role=status]'),out=pane.querySelector('.extraResult'),save=pane.querySelector('button');
  if(!annuity)el('to').value=2025;
  function draw(){
    out.replaceChildren();save.disabled=true;save.onclick=null;
    try{
      let csv;
      if(annuity){
        const z=PensionExamples.benefits(source,el('option').value,num('primary'),num('secondary')),p=z.selected;
        csv=z.csv;
        status.textContent='Option '+p.option+' · '+rs(p.personal)+' to the primary life · '+rs(p.survivor)+' to the second life · '+rs(p.nominee)+' guaranteed to nominees · '+rs(p.refund)+' price returned';
        out.innerHTML=table(['Option','Terms','First yearly amount (₹)','Primary','Second life','Guaranteed to nominee','Price returned','Total'],
          z.summary.map(r=>[r[0],r[1],...r.slice(2).map(rs)]))+
          '<details><summary>Yearly income for option '+p.option+'</summary>'+table(['Year','Primary','Second life','Nominee'],p.rows.map(r=>[r[0],...r.slice(1).map(rs)]))+'</details>'+
          '<p>Assumes each death follows the last completed policy year. Guaranteed payments continue for their stated term. The price is returned separately as a lump sum in F and J. Totals add payments at different dates without discounting. Yearly rates are fixed to the '+link(source.source,'LIC brochure example')+'. No current quote, monthly conversion, surrender, tax or alternative death benefit is calculated.</p>';
      }else{
        for(const opt of el('from').options)opt.disabled=opt.value>el('to').value;
        for(const opt of el('to').options)opt.disabled=opt.value<el('from').value;
        const z=PensionExamples.tier(source,+el('from').value,+el('to').value,num('initial'),num('annual'),num('equity'),num('corp'));
        csv=z.csv;
        status.textContent=rs(z.paid)+' contributed · '+z.govt+'% government securities · Annual reset to target weights';
        out.innerHTML=table(['Pension manager','Ending balance','Gain or loss','Annualised mix return'],
          z.results.map(r=>[r.name,rs(r.value),rs(r.value-z.paid),r.returnPct.toFixed(2)+'%']))+
          '<details><summary>Financial years by manager</summary>'+table(['Manager','From April','E','C','G','Mix','Balance'],z.results.flatMap(r=>r.years.map(y=>[y[0],y[1],...y.slice(2,6).map(v=>v.toFixed(2)+'%'),rs(y[6])])))+'</details>'+
          '<p>Starting sums and contributions enter before the annual return. Six managers have full histories in the '+link(source.report+'#page=74','NPS Trust 2025–26 report')+'. This selection omits shorter histories. The mix illustrates asset behaviour. Eligibility, permitted allocations, subscriber charges, taxes, withdrawals and annuity requirements are excluded. The projection above still uses its own assumptions.</p>';
      }
      for(const table of out.querySelectorAll('.scroll'))table.tabIndex=0;
      save.disabled=false;save.onclick=()=>saveCSV(csv,'lakshya-'+key+'-illustration.csv');
    }catch(e){
      if(e instanceof TypeError||e instanceof ReferenceError)throw e;
      status.textContent=e.message;
    }
  }
  pane.oninput=draw;draw();
}
