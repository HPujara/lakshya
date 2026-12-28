'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../app/engine');
const p={...L.defaults,years:2,sip:2000,target:36000,equity:0,fixed:0,step:0,saved:0,inflation:0,fee:0};
const q={target:12000,years:1,saved:0},paths=[[0,0]];
test('Exactly one full budget after either deadline',()=>{
  for(const [a,b] of [[p,q],[{...p,...q},p]]){
    assert.equal(L.family(a,b,paths,1000).both,0);
    const result=L.family(a,b,paths,1000,true);
    assert.equal(result.both,1);
    assert.equal(result.bestFirst,1000);
    assert.equal(L.family({...a,sip:1999},b,paths,1000,true).best,0);
  }
});
test('Equal deadlines, missed expenses and full pauses cannot be repaired by a transfer',()=>{
  const a={...p,years:1,target:12000};
  assert.deepEqual(L.family(a,q,paths,1000,false),L.family(a,q,paths,1000,true));
  assert.equal(L.family({...p,expense:1,shockYear:2},q,paths,1000,true).both,0);
  assert.equal(L.family({...p,saved:20000,stop:12,shockYear:2},q,paths,1000,true).both,0);
  assert.equal(L.family({...p,target:1000,expense:15000,shockYear:1},q,paths,1000,true).both,0);
});
test('Step-ups and pauses affect redirected payments exactly once',()=>{
  const a={...p,step:10,stop:4,shockYear:2,target:29600};
  const year=L.familySchedule(a,q,1000)[1];
  assert.deepEqual(year,{year:2,activeMonths:8,one:1100,two:0,extra:1100,redirectedOne:2200,redirectedTwo:0});
  assert.equal(L.family(a,q,paths,1000,true).both,1);
  assert.equal(L.family({...a,target:29601},q,paths,1000,true).both,0);
});
test('Against an independent monthly ledger, every split, two deadline orders and paired markets',()=>{
  const d=Array.from({length:12},(_,i)=>Array.from({length:4},(_,j)=>({
    equity:Array.from({length:12},(_,m)=>(i*13+7*m+j)%24-11),
    gilt:Array.from({length:12},(_,m)=>(i+3*m+j)%8-3)
  })));
  const a={...p,defensive:'gilt',equity:80,fee:1,glide:true,step:8,sip:120,saved:100,crash:22,
    shockYear:2,expense:210,stop:3,years:4,target:3500};
  const b={target:1700,saved:0,years:2};
  for(const [main,other] of [[a,b],[{...a,...b},{...b,years:4,target:3550}]]){
    const funded=(path,goal,start,primary)=>{
      let balance=goal.saved;
      for(let j=0;j<goal.years;j++){
        const w=L.weight({...main,years:goal.years},j+1);
        for(let m=0;m<12;m++){
          const equity=j===main.years-2?(m===0?-22:0):path[j].equity[m];
          balance*=(1+(w*equity+(1-w)*path[j].gilt[m])/100)*.99**(1/12);
          if(j!==1||m>=3)balance+=(j<2?start:120)*1.08**j;
        }
        if(j===1&&primary)balance-=210;
        if(balance<0)return false;
      }
      return balance>=goal.target;
    };
    const counts=[];
    for(let x=0;x<=120;x++){
      const actual=d.filter(row=>funded(row,main,x,true)&&funded(row,other,120-x,false)).length;
      counts.push(actual);
      const z=L.family(main,other,d,x,true);
      assert.equal(z.both,actual);
    }
    const result=L.family(main,other,d,60,true);
    assert.equal(Math.max(...counts),result.best);
    assert.equal(counts[result.bestFirst],result.best);
    assert.ok(result.best>0);
  }
});