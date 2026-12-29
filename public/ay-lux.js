/* AY AI: attachment conversion (PDF/video), send animation, manual knowledge text */
(()=>{
const fa=()=>document.documentElement.lang!=="en";
async function pdfText(file){
  const lib=await import("/vendor/pdf.min.mjs");lib.GlobalWorkerOptions.workerSrc="/vendor/pdf.worker.min.mjs";
  const doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;let out="";
  for(let p=1;p<=doc.numPages&&out.length<300000;p++){const c=await(await doc.getPage(p)).getTextContent();out+=c.items.map(i=>i.str+(i.hasEOL?"\n":" ")).join("")+"\n\n"}
  if(!out.trim())throw new Error(fa()?"این PDF متن قابل استخراج ندارد (احتمالاً اسکن است).":"This PDF has no extractable text.");
  while(new Blob([out]).size>1048576)out=out.slice(0,Math.floor(out.length*.9));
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
window.AYMedia=async f=>/\.pdf$/i.test(f.name)?pdfText(f):f.type.startsWith("video/")?videoFrames(f):f;
window.AY_fly=(box,text)=>{
  if(!box||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const r=box.getBoundingClientRect(),n=document.createElement("div"),rtl=document.documentElement.dir==="rtl";
  n.className="ay-fly";n.dir="auto";n.textContent=text.slice(0,220);n.style.cssText=`left:${r.left}px;top:${r.top}px;max-width:${r.width}px`;document.body.append(n);
  const w=n.offsetWidth,host=(box.closest(".chat-page")||document.body).getBoundingClientRect();
  const x=(rtl?host.left+20:host.right-w-20)-r.left,y=-Math.min(r.top-90,innerHeight*.45);
  n.animate([{transform:"none",opacity:1},{transform:`translate(${x*.4}px,${y*.6}px) scale(1.05)`,opacity:1,offset:.55},{transform:`translate(${x}px,${y}px) scale(.96)`,opacity:0}],{duration:750,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"}).finished.finally(()=>n.remove());
};
window.AY_addText=(col,done)=>{
  const t=fa(),d=document.createElement("dialog");d.className="ay-dialog";d.dir=t?"rtl":"ltr";
  d.innerHTML=`<form><h3>${t?"افزودن متن":"Add text"}</h3><input name="title" maxlength="160" placeholder="${t?"عنوان":"Title"}"><textarea name="value" rows="9" maxlength="80000" required placeholder="${t?"متن را تایپ کنید…":"Type your text…"}"></textarea><p role="alert"></p><menu><button type="button">${t?"انصراف":"Cancel"}</button><button>${t?"ذخیره":"Save"}</button></menu></form>`;
  const f=d.firstChild,save=f.querySelectorAll("button")[1];f.querySelector("button").onclick=()=>d.close();d.onclose=()=>d.remove();
  f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await window.AY.addText(f.elements.title.value,f.elements.value.value,col);d.close();done()}catch(err){f.querySelector("p").textContent=err.message;save.disabled=false}};
  document.body.append(d);d.showModal();
};
})();
