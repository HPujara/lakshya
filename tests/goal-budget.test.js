'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/goal-budget'),H=require('../app/household');
const h={...H.defaults,pay:1000,raise:0,spend:0,rise:0,people:0,loan:0,cash:0,reserve:0};
const goal=(name,n,target,saved=0)=>({name,due:M.date(h.start,n-1),target,saved});
const plan={cap:100,rate:0,goals:[goal('A',1,100),goal('B',2,200)],events:[]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
test('reprice after a cut, pay the target once and stop contributing to expired goals',()=>{
  const {priority:a,shared:b}=M.compare(h,plan);
  assert.deepEqual(a.rows.map(r=>r.deposits),[[100,0],[0,100]]);
  assert.deepEqual(b.rows.map(r=>r.deposits),[[50,50],[0,100]]);
  assert.deepEqual(a.goals.map(g=>g.gap),[0,100]);
  assert.deepEqual(b.goals.map(g=>g.gap),[50,50]);
  assert.equal(a.met,1);assert.equal(b.met,0);
  assert.equal(a.rows[1].need,200);assert.equal(b.rows[1].need,150);
  assert.equal(a.cash,1800);assert.equal(a.firstCap,h.start);
});
test('equal dates use row order and proportional requests, with no duplicate withdrawals',()=>{
  const c={...plan,goals:[goal('B',1,70),goal('A',1,80),goal('C',1,120,70)]};
  const z=M.compare(h,c);
  assert.deepEqual(z.priority.rows[0].deposits,[70,30,0]);
  assert.deepEqual(z.shared.rows[0].deposits,[35,40,25]);
  assert.equal(z.shared.rows[0].withdrawals,170);
});
test('effective annual growth, end-month funding and pre-funded goals',()=>{
  const c={...plan,rate:12,goals:[goal('A',12,1120,1000),goal('B',1,100,100)]};
  const {goals,rows,met}=M.compare(h,c).priority;
  near(goals[0].earnings,120);near(goals[0].paid,0);
  near(goals[1].withdrawn,100);assert.ok(goals[1].balance>0);
  near(rows.at(-1).balances[1],goals[1].balance);
  assert.equal(met,2);
});
test('one-off expenses, new salary, pay interruption and anniversary raises have explicit order',()=>{
  const c={...plan,goals:[goal('A',14,5000)],events:[
    {kind:'pay',date:'2027-03',amount:2000},{kind:'expense',date:'2027-02',amount:800},
    {kind:'bonus',date:'2027-02',amount:150},{kind:'pay',date:'2028-02',amount:0}]};
  const z=M.compare({...h,raise:5,loss:3,off:1},c).priority;
  assert.equal(z.rows[1].home,800);assert.equal(z.rows[1].bonus,150);
  assert.equal(z.rows[1].cash,1150);assert.equal(z.rows[2].salary,0);
  assert.equal(z.rows[3].salary,2000);assert.equal(z.rows[12].salary,2100);assert.equal(z.rows[13].salary,0);
});
test('loan arrears precede goal deposits, fixed deposit maturity credited once, reserves protected',()=>{
  const fd={opened:'2026-06-01',last:{date:'2027-02-01',balance:500}};
  const z=M.compare({...h,pay:0,loan:200,apr:0,months:2,reserve:1},plan,fd).priority;
  assert.equal(z.firstGap,h.start);
  assert.equal(z.rows[0].arrears,100);assert.equal(z.rows[0].one,0);
  assert.equal(z.rows[1].catchUp,100);assert.equal(z.rows[1].transfer,500);
  assert.equal(z.arrears,0);assert.equal(z.cash,200);assert.equal(z.rows[1].one,100);
  const limited=M.compare({...h,spend:500,reserve:1},plan).priority;
  assert.equal(limited.rows[0].one,0);assert.equal(limited.firstCut,h.start);
});
test('every rupee reconciles for ten overlapping goals and a forty-year horizon',()=>{
  const c={...plan,cap:24000,rate:6,
    goals:Array.from({length:10},(_,i)=>goal('Study '+i,(i+1)*48,1200000+i*750000,50000)),
    events:[{kind:'bonus',date:'2035-05',amount:25000},{kind:'expense',date:'2034-05',amount:250000}]};
  const z=M.compare({...H.defaults,loss:10,off:3},c);
  for(const s of Object.values(z)){
    assert.equal(s.rows.length,480);
    for(const r of s.rows){
      near(r.opening+r.salary+r.bonus+r.transfer,r.paidEMI+r.catchUp+r.paidLiving+r.one+r.cash);
      near(r.need,r.capped+r.limited+r.one);
      near(r.deposits.reduce((a,b)=>a+b,0),r.one);
      assert.ok(r.one<=c.cap+.00001);
      if(r.one>0)assert.ok(r.cash>=r.floor-.00001);
    }
    for(const g of s.goals){
      near(g.saved+g.paid+g.earnings,g.withdrawn+g.balance);
      near(g.withdrawn+g.gap,g.target);
    }
  }
  assert.equal(M.csv(h,c,z,false).filter(row=>row[0]==='2066-12').length,2);
});
test('reject invalid dates, duplicate pay changes, unsafe spreadsheet names and invalid amounts',()=>{
  const pay={kind:'pay',date:h.start,amount:1};
  for(const override of [{goals:[]},{goals:[goal('Bad',481,1)]},{goals:[goal('bad',1,1,2)]},
    {goals:[goal(' A ',1,1),goal('a',2,1)]},{goals:[goal('=1+1',1,1)]},
    {events:[pay,pay]},{events:[{...pay,date:'2027-03'}]},{events:[{...pay,amount:-1}]},{rate:Infinity},{cap:NaN}])
    assert.throws(()=>M.compare(h,{...plan,...override}));
  const hindi=goal('शिक्षा',1,1);
  assert.equal(M.compare(h,{...plan,goals:[hindi]}).priority.met,1);
});

test('All loans reduce available cash once and export with distinct terms',()=>{
  const b={...h,loan:400,months:2,apr:0,loans:[{loan:750,months:1,apr:0}]};
  const z=M.compare(b,plan);
  for(const r of Object.values(z)){
    near(r.rows[0].paidEMI,950);near(r.rows[0].one,50);
    near(r.rows[1].paidEMI,200);
  }
  const csv=M.csv(b,plan,z,false);
  assert.ok(csv.some(row=>row[0]==='Loan 2 loan'&&row[1]===750));
  assert.doesNotMatch(String(csv),/object Object/);
});
