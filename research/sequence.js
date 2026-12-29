'use strict';
const {mean,sd,dot}=require('./panel');
const {random}=require('../app/engine');
const sigmoid=x=>1/(1+Math.exp(-x));
const seeds=[17,43,89];
// One recurrent unit. Carry the exact derivative of the state with respect
// to every parameter through the short input sequence (forward-mode AD).
function evaluate(kind,w,x){
  const last=w.length-2,grad=w.map(()=>0);
  let h=0;
  if(kind==='CNN'){
    for(let t=2;t<x.length;t++){
      const activation=Math.tanh(w[0]*x[t-2]+w[1]*x[t-1]+w[2]*x[t]+w[3]);
      const weight=t===x.length-1?.55:.05;
      h+=weight*activation;
      for(let j=0;j<4;j++)grad[j]+=weight*(1-activation**2)*(j===3?1:x[t-2+j]);
    }
  }else{
    let cell=0,previous=0;
    const dc=w.map(()=>0);
    for(const a of x){
      const f=sigmoid(w[0]*a+w[1]*h+w[2]);
      const i=sigmoid(w[3]*a+w[4]*h+w[5]);
      const reset=kind==='GRU'?i:1;
      const g=Math.tanh(w[6]*a+w[7]*reset*h+w[8]);
      const o=kind==='GRU'?1:sigmoid(w[9]*a+w[10]*h+w[11]);
      cell=kind==='GRU'?f*h+(1-f)*g:f*cell+i*g;
      const u=Math.tanh(cell);
      for(let j=0;j<last;j++){
        const dh=grad[j],dx=j%3===0?a:j%3===1?h:1;
        const df=f*(1-f)*(w[1]*dh+(j<3?dx:0));
        const di=i*(1-i)*(w[4]*dh+(j>=3&&j<6?dx:0));
        const dg=(1-g*g)*(w[7]*(reset*dh+(kind==='GRU'?di*h:0))+(j>=6&&j<9?(j===7?reset*h:dx):0));
        if(kind==='GRU')grad[j]=df*(h-g)+f*dh+(1-f)*dg;
        else{
          const dO=o*(1-o)*(w[10]*dh+(j>=9?dx:0));
          dc[j]=f*dc[j]+df*previous+i*dg+di*g;
          grad[j]=dO*u+o*(1-u*u)*dc[j];
        }
      }
      h=kind==='GRU'?cell:o*u;
      previous=cell;
    }
  }
  for(let j=0;j<last;j++)grad[j]*=w[last];
  grad[last]=h;grad[last+1]=1;
  return {value:w[last]*h+w[last+1],grad};
}
function train(kind,rows,seed,ablate=false){
  const rng=random(seed),v=rows.map(r=>r.y),m=mean(v),s=sd(v)||1;
  const size={CNN:6,LSTM:14,GRU:11}[kind];
  const w=Array.from({length:size},()=>rng()-.5);
  const input=r=>r.seq.map((a,j)=>(ablate&&j<11?0:(a-m)/s));
  const samples=rows.map(r=>[input(r),(r.y-m)/s]);
  const first=w.map(()=>0),second=w.map(()=>0);
  for(let t=1;t<=32;t++){
    const grad=w.map(()=>0);
    for(const [x,y] of samples){
      const e=evaluate(kind,w,x);
      for(let j=0;j<size;j++)grad[j]+=(e.value-y)*e.grad[j]/rows.length;
    }
    for(let j=0;j<size;j++){
      first[j]=.9*first[j]+.1*grad[j];
      second[j]=.999*second[j]+.001*grad[j]**2;
      w[j]-=.04*(first[j]/(1-.9**t))/(Math.sqrt(second[j]/(1-.999**t))+1e-8);
    }
  }
  return r=>Math.exp(m+s*evaluate(kind,w,input(r)).value);
}
// A tied linear one-unit autoencoder. Fit the principal direction on training windows only.
function reconstruction(rows){
  const centers=rows[0].seq.map((_,j)=>mean(rows.map(r=>r.seq[j])));
  const center=r=>r.seq.map((a,i)=>a-centers[i]);
  const X=rows.map(center);
  let w=centers.map(()=>1);
  for(let k=0;k<40;k++){
    const y=X.map(x=>dot(x,w));
    const v=w.map((_,j)=>mean(X.map((x,i)=>x[j]*y[i])));
    const norm=Math.hypot(...v)||1;w=v.map(a=>a/norm);
  }
  return r=>{const x=center(r),q=dot(w,x);return mean(x.map((a,j)=>(a-w[j]*q)**2));};
}
module.exports={train,evaluate,reconstruction,seeds};
