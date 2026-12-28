/* Source-dated price reference and isolated cash sale illustration. */
(function(root){
  'use strict';
  // All India, General, Combined, 2012=100. December year-on-year first releases.
  const cpi=[
  {
    "year": 2016,
    "released": "2017-01-12",
    "pct": 3.41,
    "source": "https://mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202016.pdf"
  },
  {
    "year": 2017,
    "released": "2018-01-12",
    "pct": 5.21,
    "source": "https://mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202017.pdf"
  },
  {
    "year": 2018,
    "released": "2019-01-14",
    "pct": 2.19,
    "source": "https://mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202018.pdf"
  },
  {
    "year": 2019,
    "released": "2020-01-13",
    "pct": 7.35,
    "source": "https://mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202019.pdf"
  },
  {
    "year": 2020,
    "released": "2021-01-12",
    "pct": 4.59,
    "source": "https://www.mospi.gov.in/sites/default/files/press_release/CPI%20Press%20Release%20December%202020.pdf"
  },
  {
    "year": 2021,
    "released": "2022-01-12",
    "pct": 5.59,
    "source": "https://mospi.gov.in/sites/default/files/press_release/CPI%20Press%20Release%20December%2020211641988826767.pdf"
  },
  {
    "year": 2022,
    "released": "2023-01-12",
    "pct": 5.72,
    "source": "https://mospi.gov.in/sites/default/files/press_release/CPI_PR_12jan23.pdf"
  },
  {
    "year": 2023,
    "released": "2024-01-12",
    "pct": 5.69,
    "source": "https://mospi.gov.in/sites/default/files/press_release/CPI_PR_12Jan24.pdf"
  },
  {
    "year": 2024,
    "released": "2025-01-13",
    "pct": 5.22,
    "source": "https://www.cpi.mospi.gov.in/PDFile/Press/PR%20December%202024.pdf"
  },
  {
    "year": 2025,
    "released": "2026-01-12",
    "pct": 1.33,
    "source": "https://www.mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202025.pdf"
  }
];
  const rules=Object.freeze({
    from:'2026-04-01',until:'2027-03-31',shortRate:.2,longRate:.125,exclusion:125000,cess:.04,
    law:'https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf',
    finance:'https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1#page=29'
  });
  function priceHistory(start=2015,asOf='2026-12-28'){
    if(!Number.isInteger(start)||start<2015||start>2024)throw Error('Choose a December from 2015 to 2024.');
    date(asOf);
    let factor=1;
    const rows=cpi.filter(row=>row.year>start&&row.released<=asOf).map(row=>{
      factor*=1+row.pct/100;return {...row,factor};
    });
    return {rows,factor,annual:rows.length?100*(factor**(1/rows.length)-1):null};
  }
  function date(s){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)
      throw Error('Enter a valid calendar date.');
    return s;
  }
  function classify(bought,sold){
    date(bought);date(sold);
    if(sold<rules.from||sold>rules.until)throw Error('This rule set covers sales from 1 April 2026 to 31 March 2027.');
    if(bought<'2018-02-01'||bought>sold)throw Error('Use purchases from 1 February 2018 through the sale date.');
    const [year,month,day]=bought.split('-').map(Number);
    const anniversary=Date.UTC(year+1,month-1,Math.min(day,new Date(Date.UTC(year+1,month,0)).getUTCDate()));
    return Date.parse(sold)>anniversary?'long':'short';
  }
  function estimate(short,long,used=0){
    if(![short,long,used].every(Number.isFinite)||used<0||used>rules.exclusion)
      throw Error('Enter the long-term threshold already used, from ₹0 to ₹1,25,000.');
    const taxableShort=Math.max(0,short);
    const adjustedLong=Math.max(0,long+Math.min(short,0));
    const relief=Math.min(adjustedLong,rules.exclusion-used);
    const taxableLong=adjustedLong-relief;
    const shortTax=taxableShort*rules.shortRate, longTax=taxableLong*rules.longRate;
    const cess=(shortTax+longTax)*rules.cess;
    return {short,long,taxableShort,taxableLong,shortTax,longTax,relief,cess,tax:shortTax+longTax+cess};
  }
  function redeem(lots,sold,price,used=0){
    if(!lots.length||!Number.isFinite(price)||price<=0)throw Error('Add a purchase and enter a positive sale NAV.');
    let cost=0,proceeds=0,short=0,long=0;
    const rows=lots.map(({bought,amount,nav})=>{
      if(![amount,nav].every(x=>Number.isFinite(x)&&x>0))throw Error('Each purchase needs a positive amount and NAV.');
      const period=classify(bought,sold);
      const value=amount/nav*price,gain=value-amount;
      cost+=amount;proceeds+=value;
      if(period==='long')long+=gain;else short+=gain;
      return {bought,amount,nav,period,value,gain};
    });
    const result=estimate(short,long,used);
    return {...result,rows,cost,proceeds,net:proceeds-result.tax};
  }
  const api={cpi,rules,priceHistory,classify,estimate,redeem};
  if(typeof module!=='undefined')module.exports=api;
  else root.LakshyaCosts=api;
})(globalThis);