"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {randomBytes,timingSafeEqual}=require("node:crypto"),{execFile}=require("node:child_process"),{promisify}=require("node:util");
const exec=promisify(execFile),root=path.resolve(__dirname,"..");
const binary=path.join(root,"research/evidence/prio3/target/release/pipeline");
const harness=path.join(root,"research/evidence/pipeline/integration.mjs");
async function runPipeline(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sovereign-run-"));
 try{
  const output=path.join(dir,"result.json");
  await exec(process.execPath,[harness,binary,output],{cwd:root,timeout:45000,maxBuffer:1024*1024,env:{...process.env,SOVEREIGN_TRACE:"0"}});
  const report=JSON.parse(fs.readFileSync(output,"utf8"));
  if(report.checks!==32||report.accepted!==5||report.rejected!==1||report.positive!==3||report.certificate?.eligible_roots!==12)throw Error("unexpected integration result");
  return report;
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function createServer({run=runPipeline}={}){
 const token=randomBytes(32).toString("hex");
 const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8")
  .replace("connect-src 'none'","connect-src 'self'")
  .replace("/*LOCAL_RUN_CONFIG*/null",JSON.stringify({token}))
  .replace("Offline demonstration","Local research demonstration")
  .replace("Offline fictional records only; no live institutional integration.","Local synthetic execution; no live institutional integration.");
 let busy=false;
 const server=http.createServer(async(req,res)=>{
  const host="127.0.0.1:"+server.address().port;
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Frame-Options","DENY");
  const send=(status,body,type="application/json; charset=utf-8")=>{res.writeHead(status,{"Content-Type":type});res.end(type.startsWith("application/json")?JSON.stringify(body):body)};
  if(req.headers.host!==host)return send(403,{error:"invalid host"});
  if(req.method==="GET"&&req.url==="/")return send(200,html,"text/html; charset=utf-8");
  if(req.method==="GET"&&req.url==="/favicon.ico"){res.writeHead(204);return res.end();}
  if(req.method!=="POST"||req.url!=="/api/investigation")return send(404,{error:"not found"});
  const supplied=req.headers["x-sovereign-run"];
  if(req.headers.origin!=="http://"+host||typeof supplied!=="string"||supplied.length!==token.length||
   !timingSafeEqual(Buffer.from(supplied),Buffer.from(token))||req.headers["transfer-encoding"]||(req.headers["content-length"]&&req.headers["content-length"]!=="0"))return send(403,{error:"invalid local request"});
  if(busy)return send(409,{error:"investigation running"});
  busy=true;
  try{const result=await run();send(200,result);}
  catch(e){console.error("Local synthetic investigation failed:",e.message);send(500,{error:"execution failed; inspect terminal"});}
  finally{busy=false;}
 });
 return server;
}
module.exports={createServer,runPipeline};
if(require.main===module){
 if(Number(process.versions.node.split(".")[0])<24||!fs.existsSync(binary)||!fs.existsSync(path.join(root,"research/evidence/credentials/node_modules/@cloudflare/blindrsa-ts"))){
  console.error("Run bash demo/run-investigation.sh first (Node 24+, Rust and installed dependencies).");process.exit(1);
 }
 const port=Number(process.env.SOVEREIGN_PORT||8765);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error("invalid port");
 const server=createServer();
 server.listen(port,"127.0.0.1",()=>console.log("Sovereign: http://127.0.0.1:"+port+" (local synthetic research; Ctrl+C to stop)"));
}
