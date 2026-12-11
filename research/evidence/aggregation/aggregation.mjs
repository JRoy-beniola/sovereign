// Experimental two-server additive sharing. Honest-client input validity is ASSUMED.
export const Q=(1n<<255n)-19n;
const mod=x=>((x%Q)+Q)%Q;
const canonical=s=>typeof s==="string"&&/^(0|[1-9][0-9]{0,76})$/.test(s)&&BigInt(s)<Q;
const hashOK=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const rootOK=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function commitmentInput(scope,root,side,share){return JSON.stringify(["sovereign-share-v1",scope,root,side,share]);}
export function split(bit,randomField){
 if(bit!==0&&bit!==1)throw Error("not a bit");
 const a=randomField();if(typeof a!=="bigint"||a<0n||a>=Q)throw Error("invalid randomness");
 return [String(a),String(mod(BigInt(bit)-a))];
}
export function envelope(scope,root,shares,digest){
 if(!rootOK(root)||!Array.isArray(shares)||shares.length!==2||!shares.every(canonical))throw Error("invalid share pair");
 return ["share-v1",...shares.map((share,i)=>digest(commitmentInput(scope,root,i,share)))];
}
export function aggregator({side,scope,N,verifyToken,verifyAction,digest}){
 if(![0,1].includes(side)||typeof scope!=="string"||!scope||!Number.isSafeInteger(N)||N<1)throw Error("configuration");
 const entries=new Map();let frozen=false,invalid=false,exported=false,manifest=null;
 function ensureOpen(){if(frozen||invalid)throw Error("aggregator closed");}
 function reserve(root){
  if(!entries.has(root)){
   if(entries.size>=N){invalid=true;throw Error("too many credentials");}
   entries.set(root,{withdrawn:false,conflicting:false,action:null,share:null});
  }
  return entries.get(root);
 }
 return {
 async submit(token,action,share,proof){
  ensureOpen();
  if(!token||token.scope!==scope||!rootOK(token.root))throw Error("invalid token scope");
  const withdrawing=action==="withdraw";
  if(withdrawing?share!==null:(!Array.isArray(action)||action.length!==3||action[0]!=="share-v1"||!action.slice(1).every(hashOK)||!canonical(share)))throw Error("invalid input");
  // Snapshot request before await: avoid mutation across verification.
  const a=withdrawing?action:action.slice(),root=token.root,t={...token};
  if(!withdrawing&&digest(commitmentInput(scope,root,side,share))!==a[side+1])throw Error("share commitment mismatch");
  if(!await verifyToken(t)||!await verifyAction(root,scope,a,proof))throw Error("invalid proof");
  ensureOpen();
  const e=reserve(root);
  if(e.withdrawn)return "withdrawn";
  if(withdrawing){e.withdrawn=true;e.share=null;e.action=null;return "withdrawn";}
  if(e.conflicting)return "conflicting";
  if(e.action){if(equal(e.action,a)&&e.share===share)return "duplicate";e.conflicting=true;e.share=null;e.action=null;return "conflicting";}
  e.action=a;e.share=share;return "accepted";
 },
 freeze(){
  if(invalid)throw Error("invalid cohort");
  frozen=true;
  if(!manifest)manifest=[...entries].filter(([,e])=>!e.withdrawn&&!e.conflicting&&e.action).map(([root,e])=>[root,e.action.slice()]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  return {scope,side,entries:manifest.map(([r,a])=>[r,a.slice()])};
 },
 // One release, only for the exact intersection of both frozen manifests.
 release(peer,minimum){
  if(!frozen||invalid||exported)throw Error("release unavailable");
  if(!Number.isSafeInteger(minimum)||minimum<2||minimum>N)throw Error("invalid minimum");
  const selected=intersection({scope,side,entries:manifest},peer,N);
  if(selected.length<minimum)throw Error("small cohort");
  let sum=0n;for(const [root] of selected)sum=mod(sum+BigInt(entries.get(root).share));
  exported=true;
  // Erase individual share references in this process; this is not secure memory wiping.
  entries.clear();manifest=null;
  return {scope,side,count:selected.length,selection:digest(JSON.stringify(selected)),sum:String(sum)};
 }
 };
}
export function intersection(a,b,N){
 if(!a||!b||a.scope!==b.scope||!([0,1].includes(a.side)&&[0,1].includes(b.side)&&a.side!==b.side))throw Error("manifest scope");
 function index(x){
  if(!Array.isArray(x.entries)||x.entries.length>N)throw Error("manifest size");
  const m=new Map();
  for(const item of x.entries){if(!Array.isArray(item)||item.length!==2)throw Error("manifest entry");
   const [root,action]=item;if(!rootOK(root)||m.has(root)||!Array.isArray(action)||action.length!==3||action[0]!=="share-v1"||!action.slice(1).every(hashOK))throw Error("manifest shape");
   m.set(root,action);
  }return m;
 }
 const x=index(a),y=index(b);
 return [...x].filter(([r,v])=>y.has(r)&&equal(v,y.get(r))).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
}
export function combine(a,b,{scope,N,threshold,f,minimum}){
 if(!Number.isSafeInteger(N)||N<2||!Number.isSafeInteger(threshold)||threshold<1||threshold>N||!Number.isSafeInteger(f)||f<0||f>N||!Number.isSafeInteger(minimum)||minimum<2||minimum>N)throw Error("configuration");
 if(!a||!b||a.scope!==scope||b.scope!==scope||a.side!==0||b.side!==1||a.count!==b.count||a.selection!==b.selection||!hashOK(a.selection)||!Number.isSafeInteger(a.count)||a.count<minimum||a.count>N||!canonical(a.sum)||!canonical(b.sum))throw Error("aggregate mismatch");
 const total=mod(BigInt(a.sum)+BigInt(b.sum));
 if(total>BigInt(a.count))throw Error("aggregate outside binary range");
 const P=Number(total),U=N-a.count,lower=Math.max(0,P-f),upper=Math.min(N,P+U+f);
 return {eligible_roots:N,contributing_roots:a.count,positive:P,unknown:U,threshold,f,lower,upper,decision:lower>=threshold?"investigate":upper<threshold?"below_threshold":"abstain",input_validity:"assumed, not proven"};
}
