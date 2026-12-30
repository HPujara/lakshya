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
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)
      throw Error('Enter a valid calendar date.');
    return s;
  }
  const debtCutoff='2023-04-01';
  function checkFund(fund){
    if(!['equity','debt','gold'].includes(fund))throw Error('Select a supported fund type.');
  }
  function marginalRate(percent){
    if(!Number.isFinite(percent)||percent<0||percent>30)throw Error('Enter a marginal rate from 0% to 30% before cess.');
    return percent/100;
  }
  function taxYear(value){
    date(value);
    if(value<rules.from||value>rules.until)throw Error('Choose a date from 1 April 2026 to 31 March 2027.');
  }
  function classify(bought,sold,fund='equity'){
    checkFund(fund);date(bought);taxYear(sold);
    if(bought<'2018-02-01'||bought>sold)throw Error('Use purchases from 1 February 2018 through the sale date.');
    if(fund==='debt'&&bought>=debtCutoff)return 'short';
    const [year,month,day]=bought.split('-').map(Number);
    const endYear=year+(fund==='debt'?2:1);
    const anniversary=Date.UTC(endYear,month-1,Math.min(day,new Date(Date.UTC(endYear,month,0)).getUTCDate()));
    return Date.parse(sold)>anniversary?'long':'short';
  }
  function estimate(short,long,used=0,fund='equity',rate){
    checkFund(fund);
    if(![short,long,used].every(Number.isFinite)||used<0||used>rules.exclusion)
      throw Error('Enter the long-term threshold already used, from ₹0 to ₹1,25,000.');
    if(fund!=='equity'&&used!==0)throw Error('The equity threshold only applies to equity funds.');
    const shortRate=fund==='equity'?rules.shortRate:marginalRate(rate);
    const taxableShort=Math.max(0,short);
    const offset=Math.min(Math.max(0,long),Math.max(0,-short));
    const adjustedLong=Math.max(0,long-offset);
    const relief=fund==='equity'?Math.min(adjustedLong,rules.exclusion-used):0;
    const taxableLong=adjustedLong-relief;
    const shortTax=taxableShort*shortRate, longTax=taxableLong*rules.longRate;
    const cess=(shortTax+longTax)*rules.cess;
    return {short,long,shortRate,longRate:rules.longRate,offset,taxableShort,taxableLong,shortTax,longTax,relief,cess,tax:shortTax+longTax+cess};
  }
  function redeem(lots,sold,price,used=0,{fund='equity',mode='all',target,rate}={}){
    if(!Array.isArray(lots)||!lots.length||!Number.isFinite(price)||price<=0)throw Error('Add a purchase and enter a positive sale price.');
    if(!['all','gross','net'].includes(mode))throw Error('Choose a sale method.');
    const whole=fund==='gold';
    const holdings=lots.map(({bought,amount,nav},i)=>{
      if(![amount,nav].every(x=>Number.isFinite(x)&&x>0))throw Error('Each purchase needs a positive amount and unit price.');
      const period=classify(bought,sold,fund);
      const units=whole?Math.round(amount/nav):amount/nav;
      if(whole&&(!Number.isSafeInteger(units)||units<1||Math.abs(units*nav-amount)>1e-7))
        throw Error('Gold ETFs trade in whole units. Check purchase '+(i+1)+' or reset the example for gold.');
      if(!Number.isFinite(units)||units<=0)throw Error('Check the purchase size.');
      return {lot:i+1,bought,amount,nav,units,period};
    }).sort((a,b)=>a.bought.localeCompare(b.bought)||a.lot-b.lot);
    const total=holdings.reduce((s,r)=>s+r.units,0);
    const max=total*price;
    if(!(max>=.01&&max<=1e12&&total<=1e13&&holdings.reduce((s,r)=>s+r.amount,0)<=1e12))
      throw Error('Check total cost and value. The calculator supports up to ₹1 trillion and 10 trillion units.');
    function quote(count){
      let left=count,cost=0,proceeds=0,short=0,long=0,remainingCost=0,remainingUnits=0,unitsSold=0;
      const rows=holdings.map(r=>{
        const taken=count===total?r.units:Math.min(r.units,left);
        left=Math.max(0,left-taken);
        const basis=taken===r.units?r.amount:taken*r.nav;
        const value=taken*price,gain=value-basis;
        cost+=basis;proceeds+=value;unitsSold+=taken;
        remainingCost+=r.amount-basis;remainingUnits+=r.units-taken;
        if(r.period==='long')long+=gain;else short+=gain;
        return {...r,taken,basis,value,gain,remaining:r.units-taken};
      });
      const result=estimate(short,long,used,fund,rate);
      return {...result,fund,sold,price,used,mode,target:mode==='all'?'':target,rows,cost,proceeds,net:proceeds-result.tax,
        unitsSold,remainingCost,remainingUnits,remainingValue:remainingUnits*price};
    }
    const full=quote(total);
    if(mode==='all')return full;
    if(!Number.isFinite(target)||target<.01||Math.abs(target-Math.round(target*100)/100)>1e-7)
      throw Error('Enter a positive cash amount with at most two decimal places.');
    const limit=mode==='net'?full.net:full.proceeds;
    if(target>limit+1e-7)throw Error('Selling everything gives '+limit.toLocaleString('en-IN',{style:'currency',currency:'INR'})+
      (mode==='net'?' after estimated tax.':' before tax.')+' Lower the requested amount.');
    if(mode==='gross'){
      const count=whole?Math.floor((target+1e-7)/price):target/price;
      if(!count)throw Error('Enter at least the price of one ETF unit.');
      return quote(Math.min(total,count));
    }
    // Each extra unit adds positive net proceeds. Search gross paise or whole ETF units.
    let low=1,high=whole?total:Math.ceil(max*100);
    const at=n=>quote(whole?n:Math.min(total,n/100/price));
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(at(mid).net+1e-7>=target)high=mid;
      else low=mid+1;
    }
    return at(low);
  }
  function ledger(purchases,sales,kind,used=0,rate){
    checkFund(kind);
    if(!Array.isArray(purchases)||!purchases.length)throw Error('Add at least one purchase above.');
    if(!Array.isArray(sales)||!sales.length||sales.length>36)throw Error('Use one to 36 sales.');
    const lots=purchases.map(({bought,amount,nav},i)=>{
      classify(bought,rules.until,kind);
      if(!Number.isFinite(amount)||amount<.01||amount>1e9||!Number.isFinite(nav)||nav<.0001||nav>1e7)
        throw Error('Check the purchase amount and price above.');
      let quantity=amount/nav;
      if(kind==='gold'){
        quantity=Math.round(quantity);
        if(quantity<1||Math.abs(quantity*nav-amount)>1e-7)throw Error('Use whole gold ETF units.');
      }
      return {bought,nav,amount,quantity,left:quantity,number:i+1};
    }).sort((a,b)=>a.bought.localeCompare(b.bought)||a.number-b.number);
    let short=0,long=0,proceeds=0,previousTax=0;
    const matches=[],rows=[];
    for(const [i,r] of sales.entries()){
      const {sold,units,price}=r;
      taxYear(sold);
      if(i&&sold<sales[i-1].sold)throw Error('Enter sales in date order.');
      if(!Number.isFinite(units)||units<=0||units>1e9||!Number.isFinite(price)||price<.0001||price>1e7||
         (kind==='gold'&&!Number.isSafeInteger(units)))throw Error('Check the units and price. Gold ETF sales require whole units.');
      let left=units,st=0,lt=0;
      for(const lot of lots){
        if(lot.bought>sold||left<=0)break;
        if(!lot.left)continue;
        const taken=Math.min(lot.left,left),term=classify(lot.bought,sold,kind);
        const cost=taken*lot.nav,gain=taken*(price-lot.nav);
        if(term==='short')st+=gain;else lt+=gain;
        matches.push({sale:i+1,lot:lot.number,bought:lot.bought,sold,term,taken,cost,gain});
        lot.left-=taken;left-=taken;
      }
      if(left>Number.EPSILON*units*8)throw Error('Sale '+(i+1)+' exceeds the units available on '+sold+'.');
      short+=st;long+=lt;
      const gross=units*price;
      proceeds+=gross;
      if(proceeds>1e12)throw Error('Combined sale proceeds exceed this illustration’s limit.');
      const tax=estimate(short,long,used,kind,rate).tax;
      const reserve=tax-previousTax;
      rows.push({sold,units,price,gross,st,lt,tax,reserve,net:gross-reserve});
      previousTax=tax;
    }
    const totals=estimate(short,long,used,kind,rate);
    const remaining=lots.reduce((a,l)=>a+l.left,0);
    const shortLoss=Math.max(0,-short-Math.max(0,long)),longLoss=Math.max(0,-long);
    const csv=[['Lakshya','Single holding FIFO','2026-27',kind],['Threshold used INR',used,'Short rate',totals.shortRate],
      ['Sale date','Units','Price','Gross','Short gain','Long gain','Cumulative tax','Reserve change','Cash after reserve'],
      ...rows.map(r=>[r.sold,r.units,r.price,r.gross,r.st,r.lt,r.tax,r.reserve,r.net]),
      ['Sale','Purchase','Bought','Sold','Term','Units','Cost','Gain'],
      ...matches.map(r=>[r.sale,r.lot,r.bought,r.sold,r.term,r.taken,r.cost,r.gain]),
      ['Lot','Bought','Paid','Purchase price','Units purchased','Remaining units'],
      ...lots.map(r=>[r.number,r.bought,r.amount,r.nav,r.quantity,r.left]),
      ['Unused short loss',shortLoss,'Unused long loss',longLoss],
      ['Threshold applied',totals.relief,'Tax including cess',totals.tax,'Net cash',proceeds-totals.tax]];
    return {rows,matches,lots,proceeds,remaining,shortLoss,longLoss,net:proceeds-totals.tax,totals,csv};
  }
  const api={ledger,cpi,rules,priceHistory,taxYear,classify,marginalRate,estimate,redeem};
  if(typeof module!=='undefined')module.exports=api;
  else root.LakshyaCosts=api;
})(globalThis);