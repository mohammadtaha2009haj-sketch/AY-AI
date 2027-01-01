// Every visit starts in chat; Home stays available from the menu.
if(location.pathname==="/"||location.pathname==="/dashboard")history.replaceState(null,"","/chat");
(()=>{
const api=async(p,b)=>{const r=await fetch("/api"+p,b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{});const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(say(d.error||d.message||"HTTP "+r.status));e.code=p==="/auth/login"&&r.status===401?"INVALID_CREDENTIALS":"SERVER";throw e}return d};
window.AYApi=api;
const apiPut=async(p,b)=>{const r=await fetch("/api"+p,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(b)});const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(say(d.error||d.message||"HTTP "+r.status));e.code="SERVER";throw e}return d};
const FA={"An account with this email already exists":"حسابی با این ایمیل وجود دارد. وارد شوید.","Too many attempts":"تلاش‌های زیاد. کمی بعد دوباره امتحان کنید.","Invalid name, email, or password":"نام دست‌کم ۲ حرف، ایمیل معتبر و رمز ۸ تا ۱۲۸ نویسه لازم است."};
const say=m=>document.documentElement.lang==="en"?m:(Object.entries(FA).find(([k])=>m.startsWith(k))?.[1]||m);
const GEMMA="@cf/google/gemma-4-26b-a4b-it",GLM="@cf/zai-org/glm-4.7-flash";
const G="gemini-3.8-flash",GL="gemini-3.5-flash-lite";
const M=[[G,"Gemini 3.8 Flash","chat"],[GL,"Gemini 3.5 Flash-Lite","chat"],[GEMMA,"Gemma 4 26B","chat"],[GLM,"GLM 4.7 Flash","chat"]];
const last={chat:GLM,file:GEMMA};
const box=document.createElement("div");
box.id="ay-credit-control";box.style.cssText="position:relative;inset:auto;z-index:70;flex:none;font-size:11px;display:flex;flex-direction:column;align-items:flex-end;gap:6px";
const skin="background:rgba(6,14,30,.94);color:#e6f0ff;border:1px solid rgba(90,150,255,.35);box-shadow:0 8px 24px rgba(0,0,0,.35);";
const panel=document.createElement("div"),pill=document.createElement("button");
panel.id="ay-quota";panel.hidden=true;panel.style.cssText=skin+"position:absolute;top:calc(100% + 8px);inset-inline-end:0;z-index:80;border-radius:14px;padding:10px 12px;width:min(260px,calc(100vw - 24px));max-height:min(70vh,520px);overflow-y:auto";
pill.type="button";pill.style.cssText=skin+"border-radius:999px;padding:7px 12px;cursor:pointer;font:inherit";
pill.setAttribute("aria-controls","ay-quota");pill.setAttribute("aria-expanded","false");
const toggle=open=>{panel.hidden=!open;pill.setAttribute("aria-expanded",String(open))};
pill.onclick=()=>{toggle(panel.hidden);if(!panel.hidden)usage()};addEventListener("keydown",e=>{if(e.key==="Escape")toggle(false)});addEventListener("click",e=>{if(!box.contains(e.target))toggle(false)});
box.append(panel,pill);const mountCreditControl=()=>{const host=document.querySelector(".app-topbar-right");if(!host)return false;const theme=host.querySelector(".topbar-theme");if(!theme)return false;if(!box.isConnected)theme.parentNode.insertBefore(box,theme);return true};const creditObserver=new MutationObserver(()=>{mountCreditControl()});creditObserver.observe(document.documentElement,{childList:true,subtree:true});mountCreditControl();
const el=(text,css="")=>{const n=document.createElement("div");n.textContent=text;n.style.cssText=css;return n};
async function usage(){try{const u=await api("/usage");const fa=document.documentElement.lang!=="en";const n=fa?{chat:"متن",file:"فایل"}:{chat:"Text",file:"File"};
box.dir=fa?"rtl":"ltr";const low=Math.min(...u.sections.map(s=>100-s.percent));pill.textContent=(fa?"نمایش اعتبار":"Show credits");
panel.replaceChildren(el(fa?"اعتبار روزانه حساب شما (برآورد داخلی AY AI)":"Your daily account credit (AY AI estimate)","opacity:.65;margin-bottom:6px"),...u.sections.map(s=>{const row=el("","margin-top:8px");const bar=el("","height:4px;border-radius:4px;background:rgba(255,255,255,.12);margin:4px 0");bar.append(el("",`height:4px;border-radius:4px;background:#7ce8f2;width:${Math.max(0,100-s.percent)}%`));row.append(el(`${n[s.section]}: ${s.remaining} / ${s.limit}`),bar,...s.models.map(x=>el(`${M.find(m=>m[0]===x.model)?.[1]||x.model.split("/").pop()}: ${x.used}`,"opacity:.65")));return row}));
const line=(name,note,pct)=>{const row=el("","margin-top:8px");row.append(el(name,"font-weight:600"),el(note,"opacity:.65"));if(pct!=null){const bar=el("","height:3px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:3px");bar.append(el("",`height:3px;border-radius:3px;background:#7ce8f2;width:${pct}%`));row.append(bar)}return row};
const left=k=>u.sections.find(s=>s.section===k)?.remaining??0;
const shared=file=>(fa?`موجودی مشترک: متن ${left("chat")}`:`Shared balance: text ${left("chat")}`)+(file?(fa?` · فایل ${left("file")}`:` · file ${left("file")}`):"")+(fa?" نورون":" neurons");
const GN={"gemini-3.8-flash":"Gemini 3.8 Flash","gemini-3.5-flash-lite":"Gemini 3.5 Flash-Lite","gemini-embedding-2":"Gemini Embedding 2","gemini-3.5-transcribe":"Gemini 3.5 Transcribe","gemini-3.8-live":"Gemini 3.8 Live"};
panel.append(el(fa?"موجودی مدل‌ها":"Balance by model","opacity:.65;margin-top:12px;padding-top:8px;border-top:1px solid rgba(255,255,255,.14)"),line("Gemma 4 26B",shared(true)),line("GLM 4.7 Flash",shared(true)),line("BGE-M3 (Embedding)",shared(false)),...(u.google||[]).map(m=>line(GN[m.model]||m.model,fa?`${m.remaining} از ${m.limit} درخواست امروز`:`${m.remaining} of ${m.limit} requests today`,Math.round(m.remaining/m.limit*100))));
mountCreditControl();}catch{box.remove()}}
const run=async(f)=>{try{return await f()}finally{usage()}};
window.AY={wire(S,demo){
const KEY="ay-auth-session",stored=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}};
fetch("/api/auth/me").then(async r=>{const s=stored();if(r.ok){own((await r.clone().json()).user);if(s?.user)await restoreAttachmentPreviews()}if(r.ok&&!s?.user){const d=await r.json();if(d.user){localStorage.setItem(KEY,JSON.stringify(user(d.user)));location.reload()}}else if(r.status===401&&s?.user){localStorage.removeItem(KEY);wipe();location.assign("/login")}}).catch(()=>{});
S.auth.requestPasswordReset=S.auth.resetPassword=async()=>{throw new Error("بازیابی رمز هنوز پشتیبانی نمی‌شود.")};
const wipe=()=>Object.keys(localStorage).filter(k=>k.startsWith("ay-demo")).forEach(k=>localStorage.removeItem(k));
const own=u=>{const e=(u.email||"").toLowerCase();if(localStorage.getItem("ay-owner")!==e){wipe();localStorage.setItem("ay-owner",e)}return u};
const user=u=>(own(u),{user:{...demo,...u,role:"user",plan:"Free",initials:(u.name||u.email)[0].toUpperCase()},accessToken:"cookie-session",demo:false});
const restoreAttachmentPreviews=async()=>{try{const store=JSON.parse(localStorage.getItem("ay-demo-conversations-v2")||"null");const messages=Object.values(store?.messages||{}).filter(Array.isArray).flat();const refs=messages.flatMap(m=>(m.attachments||[]).filter(a=>a.kind==="image"&&a.id&&a.id!=="local").map(a=>({a,id:a.id}))).slice(-12);await Promise.all(refs.map(async({a,id})=>{try{const r=await fetch("/api/download/"+encodeURIComponent(id));if(r.ok)a.previewUrl=URL.createObjectURL(await r.blob())}catch{}}));if(refs.length)localStorage.setItem("ay-demo-conversations-v2",JSON.stringify(store))}catch{}};
S.auth.signIn=async c=>{const d=await api("/auth/login",c);usage();return user(d.user)};
S.auth.signUp=async c=>{const d=await api("/auth/signup",c);if(!d.user){const e=new Error(d.message);e.code="SERVER";throw e}usage();return user(d.user)};
const out=S.auth.signOut;S.auth.signOut=async(...a)=>{await api("/auth/logout",{}).catch(()=>{});box.remove();wipe();return out?.apply(S.auth,a)};
S.profile.getProfile=async()=>api("/profile");
S.profile.updateProfile=async(data)=>{const profile=await apiPut("/profile",data);const session=stored();if(session?.user)localStorage.setItem(KEY,JSON.stringify({...session,user:{...session.user,...profile}}));return profile};
S.models.list=async()=>{const catalog=await api("/models");const server=new Map((catalog.models||[]).map(x=>[x.id,x]));const colors=["#7ce8f2","#b9a6ff","#86efac","#f0c77b"];const list=M.filter(([id])=>server.has(id)).map(([id,fallback,category],i)=>{const model=server.get(id);const chat=category==="chat";const gem=id===G||id===GL;const contextWindow=gem?1048576:id===GEMMA?256000:id===GLM?131072:void 0;const capabilities=chat?{text:true,vision:id===GEMMA||gem,documents:true,streaming:false,contextWindow}:{text:true};return{id,name:model.name||fallback,provider:model.provider||"Workers AI",description:model.capability||"",category,task:model.task,capabilities,contextWindow,pricing:{tier:"free"},availability:"available",enabled:true,accent:colors[i%colors.length],demo:false,freeTier:!!model.freeTier}});
const base=list.find(x=>x.id===GEMMA);return base?[...list,{...base,category:"file",version:"4",description:"File and document generation",capabilities:{text:true,documents:true,fileGeneration:true,contextWindow:base.contextWindow}}]:list};
S.chat.send=o=>run(async()=>{
const model=M.some(x=>x[0]===o.modelId&&x[2]==="chat")?o.modelId:last.chat;last.chat=model;
let records=[];try{records=JSON.parse(localStorage.getItem("ay-demo-conversations-v2")).messages[o.conversationId]||[]}catch{}
const past=records.filter(m=>m.content&&(m.role==="user"||m.role==="assistant")).map(m=>({role:m.role,content:m.content}));
if(past.at(-1)?.role==="user"&&past.at(-1).content===o.message)past.pop();
const messages=[...past,{role:"user",content:o.message}].slice(-12);
const oldFiles=records.flatMap(m=>(m.attachments||[]).filter(a=>a.status==="uploaded"&&a.id).map(a=>a.id));
const newFiles=(o.attachments||[]).filter(a=>a.status==="uploaded"&&a.id).map(a=>a.id);
const files=[...new Set([...oldFiles,...newFiles])].slice(-5);
const d=await api("/chat",{model,messages,files});if(d.error)throw new Error(d.error);
let content=d.text;
if(d.file){const id="f"+Date.now().toString(36);await fileStore("readwrite",t=>t.put(d.file,id));content+=`\n\n[📄 ${d.file.name.replace(/[\[\]]/g,"")} — دانلود](#ayfile-${id})`}
return{content,mock:false,usage:{inputTokens:d.usage?.prompt_tokens||0,outputTokens:d.usage?.completion_tokens||0}}});
const make=S.files.generate;window.AY.build=make;S.files.generate=o=>run(async()=>{if(!["pdf","docx","xlsx","txt","md","csv","code"].includes(o.fileType))throw new Error("این فرمت هنوز پشتیبانی نمی‌شود.");
const rs=window.AY.refs||[];
if(rs.length&&o.fileType==="pdf"&&rs.every(r=>r.mime.startsWith("image/"))&&/تبدیل|convert/i.test(o.prompt)&&!/متن|text|ترجمه|translat/i.test(o.prompt))return imagePdf(rs);
const model=M.some(x=>x[0]===o.modelId&&x[2]==="chat")?o.modelId:last.file;last.file=model;const d=await api("/file",{prompt:o.prompt,fmt:o.fileType.toUpperCase(),model,language:(o.language||"typescript").toLowerCase(),refs:window.AY.refs||[]});
const generated=await make({...o,_doc:d.doc});return{...generated,mock:false}});
const knowledgeCollectionKey="ay-demo-knowledge-collections-v1";
const localKnowledgeCollections=()=>{try{const v=JSON.parse(localStorage.getItem(knowledgeCollectionKey)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
S.knowledge.listDocuments=async()=>{const d=await api("/knowledge");return(d.documents||[]).map(x=>({id:x.id,name:x.title,kind:x.kind,collectionId:x.col,size:Number(x.bytes)||0,chunks:Number(x.chunks)||0,status:x.status==="ready"?"indexed":x.status,createdAt:new Date(Number(x.created_at)*1000).toISOString(),updatedAt:new Date(Number(x.updated_at)*1000).toISOString(),value:x.value||"",sourceValue:x.sourceValue||"",mock:false}))};
S.knowledge.listCollections=async()=>{const d=await api("/knowledge");const docs=d.documents||[];const names=[...new Set(["General",...docs.map(x=>x.col).filter(Boolean),...localKnowledgeCollections().map(x=>x.name)])];const colors=["#7ce8f2","#b9a6ff","#86efac","#f0c77b"];return names.map((name,i)=>({id:name,name,color:colors[i%colors.length],count:docs.filter(x=>x.col===name).length}))};
S.knowledge.createCollection=async(name)=>{const clean=String(name||"").trim().slice(0,80);if(!clean)throw new Error("نام مجموعه لازم است.");const d=await S.knowledge.listCollections();if(d.some(x=>x.name.toLowerCase()===clean.toLowerCase()))throw new Error("این مجموعه از قبل وجود دارد.");const next=[...localKnowledgeCollections(),{name:clean}];localStorage.setItem(knowledgeCollectionKey,JSON.stringify(next));return{id:clean,name:clean,color:["#7ce8f2","#b9a6ff","#86efac","#f0c77b"][d.length%4],count:0}};
S.knowledge.addText=async(title,value,col)=>{const d=await api("/knowledge",{type:"text",title,value,col:col||"General"});usage();return d};
window.AY.addText=S.knowledge.addText;
S.knowledge.uploadDocument=async(file,collectionId,onProgress)=>{
// Every document type is turned into text in the browser or by the server, then sent in parts.
const name=file.name,base64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(",")[1]);r.onerror=no;r.readAsDataURL(f)});
let value;
if(/\.pdf$/i.test(name))value=await window.AYPdf(file,onProgress);
else if(file.type.startsWith("image/"))value=(await api("/ocr",{image:await base64(await window.AYMedia(file))})).text;
else if(/\.(docx|xlsx|xls|odt|ods)$/i.test(name))value=(await api("/extract",{name,mime:file.type,data:await base64(file)})).text;
else if(/^(audio|video)\//.test(file.type))throw new Error("فایل صوتی و ویدیویی متن قابل ذخیره ندارد.");
else{value=await file.text();if(value.includes("\0"))throw new Error("این نوع فایل متن قابل خواندن ندارد.")}
value=(value||"").trim();if(!value)throw new Error("متنی در فایل پیدا نشد.");
const col=collectionId||"General";let indexed,at=0;
while(at<value.length){let end=Math.min(value.length,at+30000);if(end<value.length){const cut=value.lastIndexOf("\n",end);if(cut>at+15000)end=cut}
const part=value.slice(at,end);if(part.trim())indexed={...indexed,...await api("/knowledge",indexed?{docId:indexed.id,value:part}:{type:"text",title:file.name,value:part,col,size:file.size})};at=end;onProgress?.(Math.round(at/value.length*100))}
usage();return{id:indexed.id,name:file.name,collectionId:col,size:file.size,chunks:indexed.chunks,status:"indexed",createdAt:new Date().toISOString(),mock:false}};
S.knowledge.deleteDocument=async(id)=>{const r=await fetch("/api/knowledge/"+encodeURIComponent(id),{method:"DELETE"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"حذف سند ناموفق بود.");return d};
S.knowledge.retryIndexing=async(id)=>{const docs=await S.knowledge.listDocuments();const doc=docs.find(x=>x.id===id);if(!doc)throw new Error("سند پیدا نشد.");const type=doc.kind==="url"?"url":"text";const r=await fetch("/api/knowledge/"+encodeURIComponent(id),{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({type,value:type==="url"?doc.sourceValue:doc.value,title:doc.name,col:doc.collectionId})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"بازسازی شاخص سند ناموفق بود.");usage();return d};
S.uploads.upload=async(file,onProgress)=>{file=await window.AYMedia(file);const ext=(file.name.split(".").pop()||"").toLowerCase();const inferred={txt:"text/plain",md:"text/markdown",markdown:"text/markdown",csv:"text/csv",json:"application/json",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp"}[ext]||"";const type=file.type||inferred;const allowed=new Set(["text/plain","text/markdown","text/csv","application/json","image/png","image/jpeg","image/webp"]);if(!allowed.has(type))throw new Error("فقط فایل‌های TXT، MD، CSV، JSON و تصویر PNG/JPG/WebP پشتیبانی می‌شوند.");const form=new FormData();const uploadFile=type===file.type?file:new File([file],file.name,{type});form.append("file",uploadFile);const r=await fetch("/api/upload",{method:"POST",body:form});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||d.message||"بارگذاری فایل ناموفق بود.");onProgress?.(100);const kind=type.startsWith("image/")?"image":"document";return{id:d.id,name:d.name,size:d.size,mime:d.type,type:d.type,kind,previewUrl:kind==="image"?URL.createObjectURL(file):void 0,status:"uploaded"}};
usage();
}};
})();

// Image to PDF is done in the browser, so the picture is kept exactly.
async function imagePdf(rs){const{jsPDF}=(await import("/app2/jspdf.es.min-BEK4kSsF.js")).j;let pdf;
for(const r of rs){const img=new Image();img.src=`data:${r.mime};base64,${r.data}`;await img.decode();
const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0);
const o=img.width>img.height?"landscape":"portrait",format=[img.width,img.height];if(pdf)pdf.addPage(format,o);else pdf=new jsPDF({unit:"px",format,orientation:o,hotfixes:["px_scaling"]});
pdf.addImage(c.toDataURL("image/jpeg",.95),"JPEG",0,0,img.width,img.height)}
const blob=pdf.output("blob"),name=rs[0].name.replace(/\.[^.]+$/,"")+".pdf";return{id:"file-"+Date.now(),name,fileType:"pdf",status:"ready",size:blob.size,createdAt:new Date().toISOString(),previewText:name,blob,mock:false}}
// PDF text; scanned (picture-only) PDFs are read page by page with the vision model.
window.AYPdf=async(file,onProgress)=>{try{return await window.AYPdfText(file)}catch(err){
const lib=await import("/vendor/pdf.min.mjs?v=4");lib.GlobalWorkerOptions.workerSrc="/vendor/pdf.worker.min.mjs?v=4";
const doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;let out="";
for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p),base=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,1600/Math.max(base.width,base.height))});
const c=document.createElement("canvas");c.width=viewport.width;c.height=viewport.height;await page.render({canvasContext:c.getContext("2d"),viewport,background:"#fff"}).promise;
try{const d=await window.AYApi("/ocr",{image:c.toDataURL("image/jpeg",.82).split(",")[1]});out+=d.text+"\n\n"}
catch(e){if(!out.trim())throw e;alert(`فقط ${p-1} صفحه از ${doc.numPages} صفحه خوانده شد: ${e.message}`);break}
onProgress?.(Math.round(p/doc.numPages*60))}
return out}};
window.AY.deleteAccount=async()=>{const password=prompt("حساب و همه اطلاعات آن برای همیشه حذف می‌شود.\nبرای تأیید، رمز عبور را وارد کنید:");if(!password)return;
const r=await fetch("/api/account",{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({password})});const d=await r.json().catch(()=>({}));
if(!r.ok)return alert(d.error||"حذف حساب ناموفق بود.");localStorage.clear();location.href="/"};
const fileStore=(mode,fn)=>new Promise((ok,no)=>{const open=indexedDB.open("ay-chat-files",1);open.onupgradeneeded=()=>open.result.createObjectStore("f");open.onerror=()=>no(open.error);
open.onsuccess=()=>{const tx=open.result.transaction("f",mode),q=fn(tx.objectStore("f"));tx.oncomplete=()=>ok(q.result);tx.onerror=()=>no(tx.error)}});
document.addEventListener("click",async e=>{const a=e.target.closest?.('a[href^="#ayfile-"]');if(!a)return;e.preventDefault();
try{const file=await fileStore("readonly",t=>t.get(a.getAttribute("href").slice(8)));if(!file)return alert("این فایل دیگر در دسترس نیست. دوباره آن را بسازید.");
const blob=await window.AYFile(file),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}catch(err){alert("ساخت فایل ناموفق بود: "+err.message)}},true);
// Reference file picker in File Studio.
new MutationObserver(()=>{const area=document.querySelector(".studio-layout textarea");if(!area){window.AY.refs=[];return}if(area.parentElement.querySelector(".ay-refs"))return;window.AY.refs=[];
const fa=document.documentElement.lang!=="en",wrap=document.createElement("div"),list=document.createElement("div"),box=document.createElement("label"),text=document.createElement("span"),input=document.createElement("input");
wrap.className="ay-refs";box.className="ay-ref";input.type="file";input.multiple=true;input.accept="image/png,image/jpeg,image/webp,.pdf,.docx,.xlsx,.txt,.md,.csv,.json,.html,.js,.ts,.py";
text.textContent=fa?"📎 افزودن تصویرها یا فایل‌های مرجع":"📎 Add reference images or files";
const draw=()=>list.replaceChildren(...window.AY.refs.map(r=>{const row=document.createElement("div"),name=document.createElement("span"),x=document.createElement("button");row.className="ay-ref";name.textContent=r.label;x.type="button";x.textContent="✕";x.setAttribute("aria-label",(fa?"حذف ":"Remove ")+r.label);x.onclick=()=>{window.AY.refs=window.AY.refs.filter(y=>y!==r);draw()};row.append(name,x);return row}));
input.onchange=async()=>{for(let file of[...input.files]){const label=file.name;try{if(/\.pdf$/i.test(file.name))file=new File([await window.AYPdf(file)],label+".txt",{type:"text/plain"});else if(file.type.startsWith("image/"))file=await window.AYMedia(file);
const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(",")[1]);reader.onerror=no;reader.readAsDataURL(file)});window.AY.refs.push({label,name:file.name,mime:file.type,data});draw()}catch(err){alert(label+": "+err.message)}}input.value=""};
box.append(input,text);wrap.append(box,list);area.after(wrap)}).observe(document.documentElement,{childList:true,subtree:true});
