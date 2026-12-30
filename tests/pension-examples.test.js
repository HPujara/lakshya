'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {tier,benefits,quote}=require('../app/pension-examples');
const repeat=n=>Array(10).fill(n);
const source={funds:{Fund:{E:[-20,30,...Array(8).fill(0)],C:repeat(10),G:repeat(5)}}};
const ann={amounts:Object.fromEntries(Array.from('ABCDEFGHIJ',c=>[c,50000]))};
test('Annual mix uses April contributions and resets weights each year',()=>{
  const {results,paid,govt,csv}=tier(source,2016,2017,1000,500,50,30);
  assert.equal(paid,2000);assert.equal(govt,20);
  assert.equal(results[0].value,(1500*.94+500)*1.19);
  assert.ok(Math.abs(results[0].returnPct-100*(Math.sqrt(.94*1.19)-1))<1e-10);
  assert.equal(csv.at(-1)[1],2017);
  assert.equal(tier(source,2025,2025,1000,0,0,0).results[0].value,1050);
});
test('Missing return, impossible allocation, empty deposits and invalid year are rejected',()=>{
  for(const a of [[2017,2016,1,1,1,1],[2016,2026,1,1,1,1],[2016,2016,0,0,0,0],
    [2016,2017,1,1,80,21],[2016,2017,1,1,-1,1],[2016,2017,1,1,2.5,1]])
    assert.throws(()=>tier(source,...a));
  assert.throws(()=>tier({funds:{X:{E:[],C:[],G:[]}}},2016,2016,1,0,1,1));
});
test('Guaranteed payments fill remaining years only',()=>{
  for(const [key,n] of Object.entries({A:0,B:5,C:10,D:15,E:20})){
    const z=quote(ann,key,3,50);
    assert.equal(z.nominee,50000*Math.max(0,n-3));
    assert.equal(z.total,50000*Math.max(3,n));
    assert.equal(quote(ann,key,21,0).total,1050000);
  }
});
test('Life increase is simple and price returns occur once',()=>{
  assert.equal(quote(ann,'G',3,0).total,50000+51500+53000);
  assert.equal(quote(ann,'F',0,0).total,1000000);
  assert.equal(quote(ann,'J',0,0).total,1000000);
  assert.equal(quote(ann,'J',4,2).total,1200000);
  assert.equal(quote(ann,'J',1,4).total,1200000);
});
test('Survivor payments start after the primary dies and stop at the second death',()=>{
  assert.equal(quote(ann,'H',1,3).survivor,50000);
  assert.equal(quote(ann,'I',1,3).survivor,100000);
  assert.equal(quote(ann,'I',3,1).survivor,0);
  const b=benefits(ann,'H',1,3);
  assert.equal(b.summary.length,10);
  assert.deepEqual(b.csv.at(-1),[3,0,25000,0]);
  for(const a of [['K',1,1],['I',-1,0],['A',61,1],['I',5,.5]])
    assert.throws(()=>benefits(ann,...a));
});
