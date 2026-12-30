'use strict';
function schemeExtras(){
  const work=$('schemeHistory'),pay=view==='epf',child=view==='child';
  work.hidden=!pay&&!child&&view!=='products';
  $('historyJump').hidden=work.hidden;
  if(work.hidden)return;
  const title=pay?'Estimate EPF credits from pay':(child?'Sukanya':'PPF')+' rate history';
  $('historyJump').textContent=title+' ↓';
  $('historyJump').onclick=()=>{work.scrollIntoView();$('schemeExtraTitle').focus({preventScroll:true});};
  const key=pay?'pay':child?'ssy':'ppf';
  for(const section of work.querySelectorAll('[data-supplement]'))section.hidden=section.dataset.supplement!==key;
  $('schemeExtraTitle').textContent=title;
  if(work.querySelector('[data-supplement="'+key+'"]'))return;
  const section=document.createElement('div');
  section.dataset.supplement=key;
  work.append(section);
  const input=(name,label,min,max,v,step=1)=>'<label>'+label+'<input class="entry" data-k="'+name+'" type="number" min="'+min+'" max="'+max+'" value="'+v+'" step="'+step+'"></label>';
  const field=k=>section.querySelector('[data-k="'+k+'"]');
  const val=k=>field(k).valueAsNumber;
  const years=Array.from({length:10},(_,i)=>'<option value="'+(2016+i)+'">'+(2016+i)+'–'+(17+i)+'</option>').join('');
  const selector=(name,label,options)=>'<label>'+label+'<select data-k="'+name+'">'+options+'</select></label>';
  const source=(url,name)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+' ↗</a>';
  section.innerHTML=(pay?
    '<p>Use monthly wages on which PF is calculated. Enter joining wages for a new member. This example assumes an ordinary covered establishment, a 12% contribution on each side and the ₹15,000 wage ceiling.</p>'+
    '<div class="extraInputs">'+input('wage','Monthly PF wages (₹)',1,1e7,15000)+input('age','Age at month start',18,80,30)+
    selector('member','Membership','<option value="eps">Existing EPF and EPS</option><option value="epf">Existing EPF only</option><option value="new">First joining since September 2014</option>')+'</div>':
    '<p>Compare monthly deposits credited by the fifth with the same amount credited on the fifteenth. Use complete April to March years for an eligible account starting at zero.</p>'+
    '<div class="extraInputs">'+input('deposit','Monthly amount (₹)',500,12500,5000,50)+selector('from','First financial year',years)+selector('to','Last financial year',years)+'</div>')+
    '<div role="status"></div><div class="extraResult"></div><button class="export" type="button">'+(pay?'Use these EPF credits above ↑':'Export monthly ledger ↓')+'</button>';
  if(!pay)field('to').value='2025';
  const status=section.querySelector('[role=status]'),output=section.querySelector('.extraResult'),button=section.querySelector('button');
  function draw(){
    button.disabled=true;button.onclick=null;output.replaceChildren();
    try{
      if(pay){
        const z=SchemeHistory.payroll(val('wage'),val('age'),field('member').value);
        status.textContent=z.reason;
        if(z.review)return;
        output.innerHTML=table(['Capped pay','Employee EPF','Employer EPF','Employer EPS','Total EPF'],
          [[rs(z.basis),rs(z.employee),rs(z.employer),rs(z.eps),rs(z.total)]])+
          '<p>Check these amounts against your passbook. Higher pensions, voluntary membership above the ceiling, special contribution rates, international workers and partial months are outside this case. The projection uses the credits you copy and its own growth and interest assumptions. It does not recheck eligibility each year.</p>'+
          '<p>'+source('https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2025/08/Annual_Report_2023-24.pdf#page=34','EPFO contribution rules')+' · '+source('https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2025/08/Annual_Report_2023-24.pdf#page=44','EPS membership')+'</p>';
        button.onclick=()=>{
          const form=productForms.epf;
          form.elements.employee.value=z.employee;form.elements.employer.value=z.employer;
          updateIncome();form.elements.employee.focus();$('schemeInputs').scrollIntoView();
        };
      }else{
        for(const opt of field('from').options)opt.disabled=opt.value>field('to').value;
        for(const opt of field('to').options)opt.disabled=opt.value<field('from').value;
        const z=SchemeHistory.savings(key,+field('from').value,+field('to').value,val('deposit'));
        status.textContent=rs(z.paid)+' deposited · '+rs(z.early)+' by day 5 · '+rs(z.late)+' on day 15 · Difference '+rs(z.early-z.late);
        output.innerHTML=table(['Year from April','Total paid','Day 5 interest','Day 15 interest','Day 5 balance','Day 15 balance'],
          z.annual.map(r=>[r.year,rs(r.paid),rs(r.first),rs(r.second),rs(r.early),rs(r.late)]))+
          '<details><summary>Monthly rates and eligible balances</summary>'+table(['Month','Rate','Day 5 eligible','Day 15 eligible','Day 5 interest','Day 15 interest'],
            z.rows.map(r=>[r.month,r.rate.toFixed(2)+'%',rs(r.e),rs(r.l),rs(r.first),rs(r.second)]))+'</details>'+
          '<p>Interest accrues monthly on the qualifying balance. This illustration rounds once at each March credit. It assumes no withdrawals, defaults or other deposits. These are account balances before any exit rules. The comparison above keeps its own rate assumption.</p>'+
          '<p>'+source('https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk='+(child?179:178),'National Savings Institute rates')+' · '+
          source('https://www.nsiindia.gov.in/writereaddata/SchemeRules/'+(child?'SukanyaSamriddhiAccountSchemeRule':'PublicProvidentFundSchemeRule')+'.pdf','Scheme rules')+'</p>';
        button.onclick=()=>saveCSV(z.csv,'lakshya-'+key+'-history.csv');
      }
      for(const el of output.querySelectorAll('.scroll'))el.tabIndex=0;
      button.disabled=false;
    }catch(e){
      if(e instanceof ReferenceError||e instanceof TypeError)throw e;
      status.textContent=e.message;
    }
  }
  section.oninput=draw;draw();
}
