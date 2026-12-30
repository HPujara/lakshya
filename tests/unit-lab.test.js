'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const U=require('../app/unit-lab');
const {transfer}=require('../research/risk');
test('Every local pair has a common interval and agrees with end-price valuation',
  {skip:!require('node:fs').existsSync(require('node:path').resolve(__dirname,'../data/series.js'))},()=>{
    require('../data/series');
    const {items}=globalThis.LAKSHYA_DATA.units;
    let n=0;
    for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
      const windows=[a,b].map(U.usable);
      const from=windows.map(p=>p[0][0].slice(0,7)).sort().at(-1);
      const to=windows.map(p=>p.at(-1)[0].slice(0,7)).sort()[0];
      const [x,y]=[a,b].map(z=>U.replay(z,from,to,5000,10));
      assert.equal(x.paid,y.paid);
      for(const t of [x,y]){
        const total=t.rows.slice(0,-1).reduce((s,r)=>s+4990*t.rows.at(-1)[2]/r[2],0);
        assert.ok(Math.abs(t.value-total)<1e-5);
        assert.ok(t.cash===null||t.cash<=t.value);
      }
      n++;
    }
    assert.equal(n,903);
  });
const sample={kind:'MF',code:'120716',points:[['2024-01-31',100],['2024-02-29',50],['2024-03-31',100]]};
test('Deposits buy units after fees and stop before valuation',()=>{
  const r=U.replay(sample,'2024-01','2024-03',110,10);
  assert.equal(r.paid,220);assert.equal(r.value,300);assert.equal(r.cash,300);
  assert.equal(r.rows.at(-1)[3],0);assert.equal(r.dd,.5);assert.equal(r.longest,1);
  assert.equal(r.annual,0);assert.equal(r.worst,-.5);
  assert.throws(()=>U.replay(sample,'2024-01','2024-03',10,10));
  assert.throws(()=>U.replay(sample,'2024-01','2024-02',100,0));
});
test('Restrict earlier history on a discontinuity, missing month or closure',()=>{
  assert.equal(U.usable({...sample,closed:true}).length,2);
  assert.equal(U.usable({...sample,points:[...sample.points,['2024-04-30',10]]}).length,1);
  assert.equal(U.usable({...sample,points:[...sample.points,['2024-05-31',100]]}).length,1);
  assert.equal(U.replay({...sample,kind:'ETF'},'2024-01','2024-03',100,0).cash,null);
  assert.throws(()=>U.stats([sample.points[0],sample.points[2]]));
});
test('Three-year eligibility is separate for every purchase',()=>{
  assert.equal(U.lot('120503','2020-01-31','2023-01-30',2000).locked,2000);
  assert.equal(U.lot('120503','2020-01-31','2023-01-31',2000).locked,0);
  assert.equal(U.replay({...sample,code:'120503'},'2024-01','2024-03',100,0).cash,0);
  assert.throws(()=>U.lot('120503','2024-01-31','2023-12-31',100));
});
test('Flexi-cap charge has an exempt fraction and two day-count boundaries',()=>{
  for(const [days,cost] of [[365,18],[366,9],[730,9],[731,0]]){
    const end=new Date(Date.parse('2020-01-01')+days*86400000).toISOString().slice(0,10);
    assert.ok(Math.abs(U.lot('122639','2020-01-01',end,1000).cost-cost)<1e-8);
  }
});
test('Flat histories have undefined correlation',()=>{
  assert.equal(U.pair([1,1],[2,2]),null);
  assert.equal(U.pair([1,2],[2,1]),-1);
  assert.throws(()=>U.pair([1],[2,3]));
});
test('A first-year contribution pause does not stop interest on the opening balance',()=>{
  const paused=U.history('epf',2024,2024,10000,1000,100,12);
  assert.equal(paused.value,10825);
  const full=U.history('epf',2024,2024,10000,1000,100,0);
  assert.equal(full.value,23200+Math.round((120000+66*1100)*.0825/12));
  assert.throws(()=>U.history('epf',2024,2025,10000));
  assert.throws(()=>U.history('epf',2024,2024,10000,1,0,13));
});
test('Renewals preserve idle cash without crediting interest twice',()=>{
  const h=U.history('deposit',2022,2024,100000);
  assert.equal(h.rows[0][1],5.5);assert.equal(h.rows[2][1],6.9);
  assert.equal(h.value+h.idle,100000+h.rows.reduce((s,r)=>s+r[4],0));
  assert.equal(h.rows[1][4],Math.round(Math.floor(h.rows[0][5]/100)*100*((1+.068/4)**4-1)));
  assert.throws(()=>U.history('deposit',2022,2023,1150));
});
test('Other-fund outcomes and future Nifty values cannot enter the downside estimate',()=>{
  const points=Array.from({length:26},(_,i)=>[new Date(Date.UTC(2017,i+1,0)).toISOString().slice(0,10),100+i]);
  const data={start:2006,monthly:Array.from({length:16},(_,k)=>Array.from({length:12},(_,j)=>Math.cos(k+j)*5)),
    units:{items:[{code:'example',kind:'E',points}]}};
  const before=transfer(data)[0].rows[0];
  points[17][1]=80;
  data.monthly[12].fill(30);
  const after=transfer(data)[0].rows[0];
  assert.equal(before[2],after[2]);assert.notEqual(before[3],after[3]);
});
