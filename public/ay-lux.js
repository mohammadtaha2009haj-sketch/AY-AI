/* AY AI: attachment conversion (PDF/video), send animation, manual knowledge text */
(()=>{
const fa=()=>document.documentElement.lang!=="en";
async function pdfText(file,limit=900000){
  const lib=await import("/vendor/pdf.min.mjs?v=4");lib.GlobalWorkerOptions.workerSrc="/vendor/pdf.worker.min.mjs?v=4";
  const doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;let out="";
  for(let p=1;p<=doc.numPages&&out.length<limit;p++){const reader=(await doc.getPage(p)).streamTextContent().getReader();for(;;){const{value,done}=await reader.read();if(done)break;out+=value.items.map(i=>(i.str||"")+(i.hasEOL?"\n":" ")).join("")}out+="\n\n"}
  if(!out.trim())throw new Error(fa()?"این PDF متن قابل استخراج ندارد (احتمالاً اسکن است).":"This PDF has no extractable text.");
  while(limit!==Infinity&&new Blob([out]).size>MAX)out=out.slice(0,Math.floor(out.length*.9));
  return new File([out],file.name+".txt",{type:"text/plain"});
}
// The models cannot read video, so four frames are sent as one image (no audio).
async function videoFrames(file){
  const v=document.createElement("video"),url=URL.createObjectURL(file);v.muted=true;v.playsInline=true;v.preload="auto";
  const wait=n=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error(fa()?"خواندن ویدیو ناموفق بود.":"Could not read the video.")),10000);v.addEventListener(n,()=>{clearTimeout(t);ok()},{once:true})});
  try{const loaded=wait("loadeddata");v.src=url;v.load();await loaded;
    const w=512,h=Math.round(w*v.videoHeight/v.videoWidth)||288,c=document.createElement("canvas");c.width=w*2;c.height=h*2;const g=c.getContext("2d"),len=isFinite(v.duration)?v.duration:1;
    for(let i=0;i<4;i++){const s=wait("seeked");v.currentTime=len*(i+.5)/4;await s;g.drawImage(v,(i%2)*w,(i>>1)*h,w,h)}
    const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.8));return new File([blob],file.name+".frames.jpg",{type:"image/jpeg"});
  }finally{URL.revokeObjectURL(url)}
}
const MAX=900000;
window.AYPdfText=async f=>(await pdfText(f,Infinity)).text();
// Large files are reduced in the browser to what the model can read, so any size can be picked.
async function image(f){
  if(f.size<=MAX)return f;
  const bmp=await createImageBitmap(f);let side=2048,blob;
  do{const k=Math.min(1,side/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.max(1,bmp.width*k|0);c.height=Math.max(1,bmp.height*k|0);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));side=side*.8|0}while(blob.size>MAX);
  bmp.close();return new File([blob],f.name+".jpg",{type:"image/jpeg"});
}
async function text(f){
  if(f.size<=MAX)return f;
  const s=(await f.slice(0,MAX).text()).replace(/\uFFFD+$/,"");return new File([s],f.name+".txt",{type:"text/plain"});
}
window.AYMedia=async f=>/\.pdf$/i.test(f.name)?pdfText(f):f.type.startsWith("video/")?videoFrames(f):f.type.startsWith("image/")?image(f):/\.(txt|md|markdown|csv|json)$/i.test(f.name)?text(f):f;
// Flies an exact copy of the new message bubble from the input box to its place in the chat.
window.AY_fly=box=>{
  if(!box||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const from=(document.querySelector(".chat-send-btn")||box).getBoundingClientRect(),old=new Set(document.querySelectorAll(".chat-bubble-user"));
  const stop=()=>{mo.disconnect();clearTimeout(timer)};
  const mo=new MutationObserver(()=>{
    const b=[...document.querySelectorAll(".chat-bubble-user")].find(n=>!old.has(n));if(!b)return;stop();
    (b.closest("article")||b).style.animation="none";b.style.animation="none";b.style.visibility="hidden";
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const to=b.getBoundingClientRect(),g=b.cloneNode(true),copy=(a,c)=>{const s=getComputedStyle(a);for(const p of s)c.style.setProperty(p,s.getPropertyValue(p));[...a.children].forEach((x,i)=>copy(x,c.children[i]))};
      copy(b,g);Object.assign(g.style,{visibility:"visible",position:"fixed",margin:"0",left:to.left+"px",top:to.top+"px",width:to.width+"px",height:to.height+"px",overflow:"hidden",zIndex:200,pointerEvents:"none"});
      g.querySelectorAll("*").forEach(n=>n.style.visibility="visible");document.body.append(g);
      // The bubble leaves the send button and grows into its place.
      const dx=from.left+from.width/2-(to.left+to.width/2),dy=from.top+from.height/2-(to.top+to.height/2);
      g.animate([{transform:`translate(${dx}px,${dy}px) scale(.12)`,opacity:.3},{transform:`translate(${dx*.4}px,${dy*.45}px) scale(.75)`,opacity:1,offset:.5},{transform:"none",opacity:1}],{duration:480,easing:"cubic-bezier(.3,0,.2,1)",fill:"both"}).finished.finally(()=>{b.style.visibility="";g.remove()});
    }));
  });
  mo.observe(document.body,{childList:true,subtree:true});const timer=setTimeout(stop,8000);
};
document.addEventListener("click",e=>{const b=e.target.closest?.(".chat-send-btn:not(.chat-stop-btn)");if(!b)return;b.classList.remove("ay-sent");void b.offsetWidth;b.classList.add("ay-sent")},true);
window.AY_addText=(col,done)=>{
  const t=fa(),d=document.createElement("dialog");d.className="ay-dialog";d.dir=t?"rtl":"ltr";
  d.innerHTML=`<form><h3>${t?"افزودن متن":"Add text"}</h3><input name="title" maxlength="160" placeholder="${t?"عنوان":"Title"}"><textarea name="value" rows="9" maxlength="80000" required placeholder="${t?"متن را تایپ کنید…":"Type your text…"}"></textarea><p role="alert"></p><menu><button type="button">${t?"انصراف":"Cancel"}</button><button>${t?"ذخیره":"Save"}</button></menu></form>`;
  const f=d.firstChild,save=f.querySelectorAll("button")[1];f.querySelector("button").onclick=()=>d.close();d.onclose=()=>d.remove();
  f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await window.AY.addText(f.elements.title.value,f.elements.value.value,col);d.close();done()}catch(err){f.querySelector("p").textContent=err.message;save.disabled=false}};
  document.body.append(d);d.showModal();
};
})();





// Keep chat height synced with visual viewport (fixes keyboard jump & scroll)
(function fixChatViewport(){
  const set = () => {
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--vvh', h + 'px');
  };
  set();
  window.visualViewport?.addEventListener('resize', set);
  window.visualViewport?.addEventListener('scroll', set);
  window.addEventListener('orientationchange', set);
})();
