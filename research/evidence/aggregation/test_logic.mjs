export async function testAggregation({Q,split,envelope,aggregator,combine,digest,randomField,certificate}){
 let checks=0;function check(v,n){if(!v)throw Error(n);checks++;}
 async function rejects(fn,n){let yes=false;try{await fn()}catch{yes=true}check(yes,n);}
 const scope="test:purpose:epoch",N=8,threshold=4,f=1,minimum=3;
 const config={scope,N,threshold,f,minimum,digest,verifyToken:async t=>t.valid===true,
 verifyAction:async (root,s,a,p)=>p===JSON.stringify([root,s,a])};
 const token=i=>({scope,root:String(i).repeat(43),valid:true}),proof=(t,a)=>JSON.stringify([t.root,scope,a]);
 const servers=()=>[0,1].map(side=>aggregator({...config,side}));
 async function send(ss,t,shares,sides=[0,1]){
  const a=envelope(scope,t.root,shares,digest);return Promise.all(sides.map(i=>ss[i].submit(t,a,shares[i],proof(t,a))));
 }
 async function put(ss,i,bit,sides){return send(ss,token(i),split(bit,randomField),sides)}
 function close(ss,min=minimum){const [a,b]=ss.map(s=>s.freeze());return combine(ss[0].release(b,min),ss[1].release(a,min),{...config,minimum:min});}
 const s=servers();const bits=[1,1,1,1,1,0];
 for(let i=0;i<bits.length;i++)await put(s,i+1,bits[i]);
 const result=close(s),r=certificate(Array.from({length:N},(_,i)=>token(i+1).root),bits.map((bit,i)=>({root:token(i+1).root,bit})),threshold,f);
 check(result.positive===5&&result.contributing_roots===6&&result.lower===r.lower&&result.upper===r.upper&&result.decision===r.decision,"exact certificate equivalence");
 await rejects(()=>s[0].release({scope,side:1,entries:[]},minimum),"second release");
 await rejects(()=>put(s,7,0),"frozen");
 const d=servers(),shares=split(1,randomField);await send(d,token(1),shares);
 check((await send(d,token(1),shares)).every(x=>x==="duplicate"),"duplicate");
 await put(d,2,1);await put(d,3,0);await put(d,4,1,[0]); // one-sided dropout
 await put(d,5,1);await d[0].submit(token(5),"withdraw",null,proof(token(5),"withdraw")); // one-sided withdrawal
 await put(d,6,1);await put(d,6,0,[1]); // conflict on one server
 check(await d[0].submit(token(5),"withdraw",null,proof(token(5),"withdraw"))==="withdrawn","withdraw idempotent");
 const dr=close(d);check(dr.contributing_roots===3&&dr.positive===2&&dr.unknown===5,"matched intersection excludes dropout, withdrawal, conflict");
 const x=servers(),p=split(1,randomField),a=envelope(scope,token(1).root,p,digest);
 await rejects(()=>x[0].submit(token(1),a,String((BigInt(p[0])+1n)%Q),proof(token(1),a)),"changed share");
 await rejects(()=>x[0].submit(token(1),a,p[0],"wrong"),"bad proof");
 await rejects(()=>x[0].submit({...token(1),valid:false},a,p[0],proof(token(1),a)),"bad credential");
 await rejects(()=>x[0].submit({...token(1),scope:"other"},a,p[0],proof(token(1),a)),"scope mismatch");
 await put(x,1,1);await rejects(()=>close(x),"minimum cohort");
 const y=servers();for(let i=1;i<=3;i++)await put(y,i,0);
 const [ma,mb]=y.map(v=>v.freeze());const ra=y[0].release(mb,minimum),rb=y[1].release(ma,minimum);
 await rejects(()=>combine(ra,{...rb,selection:"f".repeat(64)},{...config}),"manifest disagreement");
 await rejects(()=>combine(ra,{...rb,sum:String((BigInt(rb.sum)+10n)%Q)},{...config}),"out-of-range total");
 const z=servers();await send(z,token(1),["0","2"]);await put(z,2,0);await put(z,3,0);
 // Deliberate negative control: one client can encode 2 rather than a bit;
 // total 2 remains in-range for 3 clients and goes undetected.
 const bad=close(z);check(bad.positive===2,"negative control: invalid bit not detected");
 const race=servers(),pending=put(race,1,1);race[0].freeze();await rejects(()=>pending,"freeze race");
 await rejects(()=>split(2,randomField),"honest encoder rejects nonbit");
 return {checks,example:result,dropout_example:dr,negative_control:{true_positive_count:0,reported_sum:bad.positive,detected:false,meaning:"malicious nonbinary shares can survive aggregate range checks"}};
}
