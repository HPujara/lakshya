'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../research/panel'),ml=require('../research/learn'),study=require('../research/study');
const neural=require('../research/sequence');
const {shiftedRidge,studyCSV}=require('../app/study-ui');
require('../data/validation.js');
const z=globalThis.GOAL_VALIDATION.study;
const source=P.read(),panel=P.features(source.rows,source.releases);
const close=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
test('Study covers 96 consecutive archived labels and only lagged predictors',()=>{
  assert.equal(z.rows.length,96);assert.equal(z.scores.length,20);
  for(const [i,r] of z.rows.entries()){
    const t=i+120,previous=source.rows[t-1];
    assert.equal(r.month,source.rows[t].period);
    assert.ok(r.through.slice(0,7)<r.month&&r.released<=r.through);
    assert.equal(r.through,previous.close_date);
    assert.deepEqual(r.x,panel[i+108].x);
    close(Math.exp(r.x[0]),previous.vol);
    close(r.actual,source.rows[t].vol);
    assert.equal(r.x.length,14);
    assert.equal(z.years[Math.floor(i/12)].n,108+12*Math.floor(i/12));
    assert.ok(Object.values(r.predictions).every(x=>Number.isFinite(x)&&x>0));
  }
});
test('Perturbing the test label and future history leaves every selected prediction unchanged',()=>{
  const modified=source.rows.map((x,i)=>i>=120?{...x,vol:45,eq:-9,gilt:3,gold:-4}:x);
  const revised=source.releases.map(c=>c.released>panel[108].through?{...c,value:80}:c);
  const check=P.features(modified,revised);
  assert.notEqual(check[108].actual,panel[108].actual);
  assert.deepEqual(check[108].x,panel[108].x);
  const train=check.slice(0,108);
  const f=study.fit(train).forecast(check[108],train);
  for(const k of Object.keys(f))assert.deepEqual(f[k],z.rows[0][k]);
  assert.equal(check[109].x[3],-9);
});
test('A CPI release on the cutoff is available, later data is excluded',()=>{
  const cutoff=panel[0].through;
  const r=P.features(source.rows,[{released:cutoff,value:7},{released:'2026-01-01',value:22}]);
  assert.deepEqual(r[0].x.slice(-2),[7,1]);
  assert.deepEqual(panel[0].x.slice(-2),[0,0]);
  for(const k of ['eq','vol','gold','gilt','period']){
    const broken=source.rows.map((v,i)=>i===90?{...v,[k]:NaN}:v);
    assert.throws(()=>P.features(broken,[]));
  }
});
test('Ridge coefficients and all 14 linear SHAP values reproduce every forecast',()=>{
  z.rows.forEach((r,i)=>{
    const fit=z.years[Math.floor(i/12)];
    close(Math.exp(fit.bias+P.sum(r.contributions)),r.predictions.Ridge);
    close(shiftedRidge(r.x,fit,0),r.predictions.Ridge);
    for(const change of [-50,15,50]){
      const seq=panel[108+i].seq.slice();seq[11]=Math.log(Math.exp(seq[11])*(1+change/100));
      const x=r.x.slice();
      [1,3,12].forEach((n,j)=>x[j]=P.mean(seq.slice(-n)));
      const eta=fit.beta.reduce((a,b,j)=>a+b*(x[j]-fit.centers[j])/fit.scales[j],fit.bias);
      close(Math.exp(eta),shiftedRidge(r.x,fit,change));
    }
  });
  assert.throws(()=>shiftedRidge([],{},51));
});
test('Annual partial dependence matches explicit replacement of every training input',()=>{
  for(const fit of z.years){
    const part=panel.slice(0,fit.n);
    const model=ml.linear(part.map(r=>r.x),part.map(r=>r.y),fit.lambda);
    for(let j=0;j<z.names.length;j++){
      const direct=P.mean(part.map(r=>{
        const x=r.x.slice();x[j]=fit.max[j];return Math.exp(model.predict(x));
      }));
      close(fit.partial[j]*Math.exp(fit.beta[j]*(fit.max[j]-fit.centers[j])/fit.scales[j]),direct);
    }
  }
});
test('Leaderboard, annual, paired ranges, seed and calibration counts tie to rows',()=>{
  const recomputed=study.summarize(z.rows);
  assert.deepEqual(recomputed.scores,z.scores);
  assert.deepEqual(recomputed.importance,z.importance);
  for(const s of z.scores){
    const m=P.mean(z.rows.map(r=>Math.abs(r.actual-r.predictions[s.name])));
    close(m,s.mae);close(m,P.mean(s.annual));
    assert.ok(s.lo<=s.hi);
    if(s.seeds.length)for(const r of z.rows)close(P.mean(r.seeds[s.name]),r.predictions[s.name]);
  }
  assert.equal(P.sum(z.calibration.map(v=>v.n)),96);
  close(z.metrics.covered,z.rows.filter(r=>r.lo<=r.actual&&r.actual<=r.hi).length/96);
  close(z.metrics.brier,P.mean(z.rows.map(r=>(r.prob-Number(r.actual>20))**2)));
});
test('Empirical CRPS agrees with an independent pairwise calculation',()=>{
  const sample=[4,5,7,10,13],actual=8;
  const a=study.band(1,sample.map(Math.log),actual);
  const expected=P.mean(sample.map(x=>Math.abs(x-actual)))-.5*P.mean(sample.flatMap(x=>sample.map(y=>Math.abs(x-y))));
  close(a.crps,expected);close(a.lo,4);close(a.hi,13);
});
test('Loss thresholds, fractional worst tail and breach chronology use past returns',()=>{
  close(P.tail([-30,-10,...Array(28).fill(0)]).es95,35/1.5);
  close(P.tail([-30,-10,...Array(28).fill(0)]).var95,10);
  const a=z.risk.analyses[0];
  for(const [i,c] of a.checks.entries()){
    const sorted=source.rows.slice(0,120+i).map(r=>r.eq).sort((x,y)=>x-y);
    close(c.var95,-sorted[Math.floor(sorted.length/20)]);
    assert.equal(c.breach,-source.rows[i+120].eq>c.var95);
  }
  assert.equal(z.risk.correlations.length,97);
  close(z.risk.concentration,.44);
});
test('Compact recurrent and convolutional gradients agree with central differences',()=>{
  for(const [kind,n] of [['LSTM',14],['GRU',11],['CNN',6]]){
    const w=Array.from({length:n},(_,i)=>.4*Math.sin(i+1)),x=Array.from({length:12},(_,i)=>Math.cos(i));
    const {grad}=neural.evaluate(kind,w,x);
    for(let i=0;i<n;i++){
      const h=1e-5,up=w.slice(),down=w.slice();up[i]+=h;down[i]-=h;
      close(grad[i],(neural.evaluate(kind,up,x).value-neural.evaluate(kind,down,x).value)/(2*h),1e-6);
    }
  }
});
test('Research CSV retains one rectangular line per month including quoted model names',()=>{
  const csv=studyCSV(z);
  assert.equal(csv.length,97);
  assert.ok(csv[0].includes('"ARIMA(1,0,0)"'));
  for(const row of csv.slice(1)){
    assert.equal(row.length,csv[0].length);
    assert.ok(row.every(v=>typeof v==='string'||Number.isFinite(v)));
  }
});


test('Annual sign check enumerates the two extreme configurations for eight equal wins',()=>{
  assert.equal(study.signCheck(Array(8).fill(-1)),2/256);
  assert.equal(study.signCheck(Array(8).fill(0)),1);
});