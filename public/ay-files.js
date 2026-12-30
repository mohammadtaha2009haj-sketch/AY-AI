// Turns the content written by the model into the real downloadable file.
(()=>{
const TYPES={html:"text/html",css:"text/css",js:"text/javascript",json:"application/json",svg:"image/svg+xml",csv:"text/csv",xml:"application/xml",md:"text/markdown"};
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
// Minimal ZIP writer (stored entries).
function zip(entries){const enc=new TextEncoder(),parts=[],dir=[];let offset=0;
for(const[name,text]of entries){const n=enc.encode(name),d=enc.encode(text);let c=-1;for(const b of d)c=crcTable[(c^b)&255]^(c>>>8);c=(c^-1)>>>0;
const head=(sig,len)=>{const v=new DataView(new ArrayBuffer(len));v.setUint32(0,sig,true);return v};
const l=head(0x04034b50,30);l.setUint16(4,20,true);l.setUint32(14,c,true);l.setUint32(18,d.length,true);l.setUint32(22,d.length,true);l.setUint16(26,n.length,true);
const e=head(0x02014b50,46);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
parts.push(l,n,d);dir.push(e,n);offset+=30+n.length+d.length}
const size=dir.reduce((a,x)=>a+x.byteLength,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);end.setUint32(12,size,true);end.setUint32(16,offset,true);
return new Blob([...parts,...dir,end],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})}
const docx=html=>{const ns='xmlns="http://schemas.openxmlformats.org/package/2006/relationships"',office="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
return zip([["[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
["_rels/.rels",`<Relationships ${ns}><Relationship Id="r1" Type="${office}/officeDocument" Target="word/document.xml"/></Relationships>`],
["word/_rels/document.xml.rels",`<Relationships ${ns}><Relationship Id="h" Type="${office}/aFChunk" Target="page.html"/></Relationships>`],
["word/document.xml",`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${office}"><w:body><w:altChunk r:id="h"/><w:sectPr/></w:body></w:document>`],
["word/page.html","\ufeff"+html]])};
// The page is laid out in a script-free frame, then cut into A4 pages between elements.
async function pdf(html){const frame=document.createElement("iframe");frame.sandbox="allow-same-origin";frame.style.cssText="position:fixed;left:-12000px;top:0;width:794px;height:1123px;border:0";
const loaded=new Promise(ok=>frame.onload=ok);frame.srcdoc=html;document.body.append(frame);
try{await loaded;const doc=frame.contentDocument;await doc.fonts?.ready;const body=doc.body,height=Math.max(body.scrollHeight,doc.documentElement.scrollHeight);frame.style.height=height+"px";
const{default:shot}=await import("/app2/html2canvas.esm-DXEQVQnt.js"),{jsPDF}=(await import("/app2/jspdf.es.min-BEK4kSsF.js")).j;
const stops=[...body.querySelectorAll("p,li,tr,h1,h2,h3,h4,pre,img,table,div,section")].map(n=>n.getBoundingClientRect().bottom).sort((a,b)=>a-b);
const out=new jsPDF({unit:"pt",format:"a4",compress:true});let top=0,page=0;
while(top<height-2&&page<200){let end=top+1123;if(end<height){const fit=stops.filter(y=>y>top+600&&y<=end).pop();if(fit)end=fit+4}else end=height;
const c=await shot(doc.documentElement,{scale:2,y:top,height:end-top,width:794,windowWidth:794,backgroundColor:"#ffffff",logging:false});
if(page++)out.addPage();out.addImage(c.toDataURL("image/jpeg",.92),"JPEG",0,0,595.28,c.height*595.28/c.width);top=end}
return out.output("blob")}finally{frame.remove()}}
window.AYFile=async({name,content})=>{const ext=name.split(".").pop().toLowerCase();
if(ext==="pdf")return pdf(content);if(ext==="docx")return docx(content);
if(ext==="xlsx"){const rows=content.split(/\r?\n/).filter(Boolean).map(line=>[...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].slice(0,-1).map(m=>m[1].replace(/^"|"$/g,"").replace(/""/g,'"')));
const g=await window.AY.build({fileType:"xlsx",prompt:name,_doc:{name,title:"",kicker:"",summary:"",sections:[],rows,code:"",language:"typescript",persian:/[\u0600-\u06ff]/.test(content)}});return g.blob}
return new Blob([(ext==="csv"?"\ufeff":"")+content],{type:(TYPES[ext]||"text/plain")+";charset=utf-8"})};
})();
