'use strict';
(function(root){
  const names={A:'Life only',B:'5 years guaranteed',C:'10 years guaranteed',D:'15 years guaranteed',
    E:'20 years guaranteed',F:'Life with purchase price returned',G:'3% simple annual increase',
    H:'Joint life · 50% continuation',I:'Joint life · 100% continuation',J:'Joint life · 100% and price returned'};
  function quote(source,option,primary,secondary){
    if(!Object.hasOwn(names,option)||![primary,secondary].every(n=>Number.isInteger(n)&&n>=0&&n<=60))
      throw Error('Enter 0–60 completed years for each life.');
    const amount=source.amounts[option],joint='HIJ'.includes(option);
    if(!Number.isFinite(amount)||amount<=0)throw Error('Check the published illustration.');
    const guarantee=({B:5,C:10,D:15,E:20})[option]||0;
    const end=Math.max(primary,joint?secondary:guarantee);
    const refund='FJ'.includes(option)?1000000:0;
    let personal=0,survivor=0,nominee=0;
    const rows=[];
    for(let year=1;year<=end;year++){
      const own=year<=primary?amount*(option==='G'?100+3*(year-1):100)/100:0;
      const other=year>primary&&joint&&year<=secondary?amount*(option==='H' ? 0.5 : 1):0;
      const beneficiary=year>primary&&year<=guarantee?amount:0;
      personal+=own;survivor+=other;nominee+=beneficiary;
      rows.push([year,own,other,beneficiary]);
    }
    return {option,amount,personal,survivor,nominee,refund,rows,total:personal+survivor+nominee+refund};
  }
  function benefits(source,option,primary,secondary){
    const all=Object.keys(names).map(k=>quote(source,k,primary,secondary));
    const selected=all.find(r=>r.option===option);
    if(!selected)throw Error('Choose a benefit option.');
    const summary=all.map(r=>[r.option,names[r.option],r.amount,r.personal,r.survivor,r.nominee,r.refund,r.total]);
    const csv=[['LIC Jeevan Akshay VII','512N337V07','Annual illustration','Before tax'],
      ['Price INR',1000000,'Entry ages',60,55,'Completed years',primary,secondary],
      ['Source',source.source],['SHA-256',source.hash],
      ['Option','Terms','First annual amount','Primary','Secondary','Guaranteed to nominee','Price returned','Total'],...summary,
      ['Option',option,'Annual income only'],['Year','Primary','Secondary','Nominee'],...selected.rows];
    return {selected,summary,csv};
  }
  function tier(source,from,to,initial,annual,equity,corporate){
    if(![from,to].every(Number.isInteger)||from<2016||to>2025||from>to)throw Error('Select complete financial years.');
    if(![initial,annual].every(v=>Number.isInteger(v)&&v>=0&&v<=1e9)||initial+annual===0)
      throw Error('Use whole rupees up to ₹100 crore per entry, with at least one positive amount.');
    if(![equity,corporate].every(v=>Number.isInteger(v)&&v>=0)||equity+corporate>100)
      throw Error('Equity and corporate debt must be whole percentages totalling at most 100%.');
    const govt=100-equity-corporate;
    const results=Object.entries(source.funds).map(([name,series])=>{
      let value=initial,growth=1;
      const years=[];
      for(let fy=from;fy<=to;fy++){
        const [e,c,g]=['E','C','G'].map(key=>series[key][fy-2016]);
        if(![e,c,g].every(v=>Number.isFinite(v)&&v> -100))throw Error('Check published scheme histories.');
        const rate=(e*equity+c*corporate+g*govt)/100;
        value=(value+annual)*(1+rate/100);growth*=1+rate/100;
        years.push([name,fy,e,c,g,rate,value]);
      }
      return {name,years,value,returnPct:100*(growth**(1/years.length)-1)};
    });
    const paid=initial+annual*(1+to-from);
    const csv=[['NPS Trust','Tier I annual replay','Annual weights E C G',equity,corporate,govt],
      ['Opening INR',initial,'Annual contribution INR',annual,'Total INR',paid],
      ['Source',source.report],['SHA-256',source.hash],
      ['Manager','FY starting','E %','C %','G %','Mix %','Closing INR'],...results.flatMap(r=>r.years)];
    return {results,paid,govt,csv};
  }
  const api={tier,names,benefits,quote};
  if(typeof module!=='undefined')module.exports=api;else root.PensionExamples=api;
})(globalThis);
