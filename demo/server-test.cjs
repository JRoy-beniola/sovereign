const assert=require("node:assert/strict");
const {createServer}=require("./serve.cjs");
(async()=>{
 const server=createServer();
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 try{
  const html=await (await fetch(origin)).text(),token=html.match(/const localRun=\{"token":"([a-f0-9]{64})"\}/)[1];
  assert.ok(html.includes("connect-src 'self'"));
  assert.equal((await fetch(origin+"/api/investigation",{method:"POST"})).status,403);
  assert.equal((await fetch(origin+"/api/investigation",{method:"POST",headers:{origin:"https://example.invalid","X-Sovereign-Run":token}})).status,403);
  assert.equal((await fetch(origin+"/api/investigation",{method:"POST",headers:{origin,"X-Sovereign-Run":token},body:"untrusted"})).status,403);
  const req=()=>fetch(origin+"/api/investigation",{method:"POST",headers:{origin,"X-Sovereign-Run":token}});
  const responses=await Promise.all([req(),req()]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
  const result=await responses.find(r=>r.status===200).json();
  assert.equal(result.checks,32);assert.equal(result.certificate.lower,2);assert.equal(result.certificate.upper,11);
  console.log("Local server access controls and actual pipeline passed");
 }finally{await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
