/* Month-end unit histories, with account restrictions kept separate from market returns. */
(function(root){
  'use strict';
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const serial=day=>12*Number(day.slice(0,4))+Number(day.slice(5,7));
  function usable(item){
    let start=0;
    const points=item.points;
    for(let i=1;i<points.length;i++){
      const [d,v]=points[i],[prev,old]=points[i-1];
      // Never value an old holding across an unadjusted NAV discontinuity.
      if(serial(d)!==serial(prev)+1||v/old<.5||v/old>2)start=i;
    }
    return points.slice(start,item.closed?-1:undefined);
  }
  function lot(code,bought,end,value){
    const days=(Date.parse(end)-Date.parse(bought))/86400000;
    if(!(days>=0)||!Number.isFinite(value)||value<0)throw Error('Invalid lot.');
    if(code==='120503'){
      const anniversary=String(Number(bought.slice(0,4))+3)+bought.slice(4);
      if(end<anniversary)return {locked:value,cost:0};
    }
    // Whole-lot liquidation with no earlier redemptions.
    const rate=code==='122639' ? .9*(days<=365 ? .02 : days<=730 ? .01 : 0) : 0;
    return {locked:0,cost:value*rate};
  }
  function stats(points){
    let peak=points[0][1],dd=0,under=0,longest=0;
    const changes=[];
    for(let i=1;i<points.length;i++){
      const v=points[i][1];
      if(!(v>0&&Number.isFinite(v))||serial(points[i][0])!==serial(points[i-1][0])+1)
        throw Error('Missing or invalid monthly value.');
      changes.push(v/points[i-1][1]-1);
      peak=Math.max(peak,v);dd=Math.max(dd,1-v/peak);
      under=v<peak?under+1:0;longest=Math.max(longest,under);
    }
    const avg=mean(changes);
    return {changes,dd,longest,annual:(points.at(-1)[1]/points[0][1])**(12/changes.length)-1,
      vol:Math.sqrt(12*mean(changes.map(v=>(v-avg)**2))),worst:Math.min(...changes)};
  }
  function pair(a,b){
    if(a.length!==b.length||a.length<2)throw Error('Use the same months.');
    const x=mean(a),y=mean(b);
    const sum=a.reduce((s,v,i)=>s+(v-x)*(b[i]-y),0);
    const div=Math.sqrt(a.reduce((s,v)=>s+(v-x)**2,0)*b.reduce((s,v)=>s+(v-y)**2,0));
    return div?Math.max(-1,Math.min(1,sum/div)):null;
  }
  function replay(item,from,to,payment,fee){
    if(!Number.isInteger(payment)||payment<=0||payment>1e7||!Number.isFinite(fee)||fee<0||fee>=payment)
      throw Error('Enter a whole monthly deposit up to ₹1 crore and a smaller nonnegative fee.');
    const points=usable(item).filter(([day])=>day.slice(0,7)>=from&&day.slice(0,7)<=to);
    if(points.length<3||points[0][0].slice(0,7)!==from||points.at(-1)[0].slice(0,7)!==to)
      throw Error('Choose at least three complete observations shared by both funds.');
    const [end,price]=points.at(-1);
    let units=0,locked=0,cost=0;
    const rows=points.map(([date,nav])=>{
      const paid=date===end?0:payment,charge=paid?fee:0;
      const added=(paid-charge)/nav;
      units+=added;
      const terms=lot(item.code,date,end,added*price);
      locked+=terms.locked;cost+=terms.cost;
      return [item.code,date,nav,paid,charge,added,units,units*nav,terms.locked,terms.cost];
    });
    const value=units*price;
    const cash=item.kind==='MF'?Math.max(0,value-locked-cost):null;
    return {rows,value,cash,locked,cost,paid:(points.length-1)*payment,...stats(points)};
  }

  // April opening quotes for new one-year National Savings Time Deposits.
  const td=[7.10,6.90,6.60,7,5.50,5.50,5.50,6.80,6.90,6.90];
  const epf=[8.65,8.55,8.65,8.50,8.50,8.10,8.15,8.25,8.25];
  function history(kind,start,end,opening,credit=0,extra=0,skip=0){
    const rates=kind==='deposit'?td:epf;
    if(!['deposit','epf'].includes(kind)||![opening,start,end,credit,extra,skip].every(Number.isInteger)||
       start<2016||start>end||end>=2016+rates.length||opening<0||opening>1e9||
       credit<0||extra<0||credit+extra>1e7||skip<0||skip>12)
      throw Error('Check the year range, balance, deposits and pause.');
    if(kind==='deposit'&&(opening<1000||opening%100))throw Error('Start with at least ₹1,000 in whole hundreds.');
    let value=opening,idle=0;
    const rows=[];
    for(let year=start;year<=end;year++){
      const rate=rates[year-2016],before=value;
      let paid=0,interest=0;
      if(kind==='deposit'){
        value-=value%100;idle+=before-value;
        interest=Math.round(value*((1+rate/400)**4-1));
      }else{
        let eligible=0;
        for(let m=0;m<12;m++){
          eligible+=value;
          const add=year===start&&m<skip?0:credit+extra;
          paid+=add;value+=add;
        }
        interest=Math.round(eligible*rate/1200);
      }
      value+=interest;
      rows.push([year,rate,before,paid,interest,value,idle]);
    }
    return {value,idle,rows};
  }
  const api={usable,lot,stats,pair,replay,history};
  if(typeof module!=='undefined')module.exports=api;
  else root.UnitLab=api;
})(globalThis);
