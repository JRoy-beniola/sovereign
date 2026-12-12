export async function testLogic({issuer,collector,certificate}){
 let checks=0;function check(v,n){if(!v)throw Error(n);checks++;}
 async function rejects(fn,n){let ok=false;try{await fn()}catch{ok=true}check(ok,n);}
 let calls=0;
 const iss=issuer(["alice","bob","carol"],async r=>{calls++;return "signed:"+r});
 const [one,two]=await Promise.all([iss.issue("alice","blindA"),iss.issue("alice","blindA")]);
 check(one===two&&calls===1,"idempotent issuance");
 await rejects(()=>iss.issue("alice","blindB"),"second credential");
 await rejects(()=>iss.issue("unknown","blindX"),"ineligible");
 const scope="example:scope:epoch1",token=i=>({scope,root:String(i).repeat(43),valid:true});
 const cfg={scope,N:3,threshold:2,f:0,certificate,verifyToken:async t=>t.valid===true,
 verifyAction:async (root,s,a,p)=>p===root+":"+s+":"+a};
 const c=collector(cfg),send=(t,a)=>c.submit(t,a,t.root+":"+scope+":"+a);
 check(c.snapshot().missing===3,"unredeemed unknown");
 check(await send(token(1),1)==="accepted","valid");
 check(await send(token(1),1)==="duplicate"&&c.snapshot().positive===1,"replay");
 await rejects(()=>send({...token(2),valid:false},1),"forgery");
 await rejects(()=>send({...token(2),scope:"other"},1),"cross-scope");
 await rejects(()=>c.submit(token(2),1,"bad"),"holder proof");
 check(await send(token(2),1)==="accepted"&&c.snapshot().decision==="investigate","certificate integration");
 check(await send(token(2),0)==="conflicting"&&c.snapshot().conflicting===1&&c.snapshot().decision==="abstain","conflict");
 check(await send(token(2),"withdraw")==="withdrawn"&&c.snapshot().missing===2,"withdrawal");
 check(await send(token(2),1)==="withdrawn"&&c.snapshot().positive===1,"no replay after withdrawal");
 check(await send(token(3),0)==="accepted","last root");
 await rejects(()=>send(token(4),1),"overissued cohort");
 let blocked=false;try{c.snapshot()}catch{blocked=true}check(blocked,"overissuance fails closed");
 const frozen=collector(cfg);frozen.freeze();
 await rejects(()=>frozen.submit(token(1),1,token(1).root+":"+scope+":1"),"immutable snapshot");
 // Async verification must not permit a pending action after freeze.
 const race=collector(cfg),pending=race.submit(token(1),1,token(1).root+":"+scope+":1");race.freeze();
 await rejects(()=>pending,"freeze race");
 const failing=issuer(["alice"],async()=>{throw Error("signing error")});
 await rejects(()=>failing.issue("alice","blindA"),"failure");
 await rejects(()=>failing.issue("alice","blindB"),"failed reservation cannot mint new token");
 return checks;
}
