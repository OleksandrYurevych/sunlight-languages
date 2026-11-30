(() => {
'use strict';
async function download({name,language,date,score,id,format="png",level="STARTER",items=54,questions=20}){
  const image=new Image();image.src='./certificate-template.jpg?v=15';await image.decode();
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,1536,1024);
  function text(value,x,y,width,size,color='#102b46',family='Georgia, serif',weight='bold'){
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
    do{ctx.font=`${weight} ${size}px ${family}`;if(ctx.measureText(value).width<=width||size<=13)break;size--}while(true);
    ctx.fillText(value,x,y,width);ctx.restore();
  }
  text(name,768,470,850,62);text(language,790,594,670,47);
  ctx.fillStyle='#0a2949';ctx.fillRect(679,645,304,46);text(level,830,668,295,29,'#ffe4a0');
  const d=new Date(date);text(Number.isFinite(d.getTime())?`${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`:'—',1222,907,153,24);
  text(id,370,907,170,19);
  ctx.fillStyle='#fff1d6';ctx.fillRect(403,782,730,37);text(`${level.endsWith(' PRACTICE')?'Written practice course':level==='FOUNDATION'?'Vocabulary course':'Introductory course'} · ${items} items · Test ${score}/${questions} · Not a CEFR qualification`,768,801,715,19,'#102b46','Arial, sans-serif');
  const blob=format==='pdf'?await pdf(canvas):await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed')),'image/png'));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(level.endsWith(' PRACTICE')?'Sunlight-Education-'+level.replace(' ','-')+'.':level==='FOUNDATION'?'Sunlight-Education-Foundation.':'Sunlight-Education.')+(format==='pdf'?'pdf':'png');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function pdf(canvas){
 const jpeg=await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(new Error('PDF export failed')),'image/jpeg',.96));
 const jpg=new Uint8Array(await jpeg.arrayBuffer()),enc=new TextEncoder(),parts=[],offsets=[0];let pos=0;
 const put=v=>{const a=typeof v==='string'?enc.encode(v):v;parts.push(a);pos+=a.length};
 const obj=(n,body)=>{offsets[n]=pos;put(`${n} 0 obj\n${body}\nendobj\n`)};
 put('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 528] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=pos;put(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1536 /Height 1024 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);put(jpg);put('\nendstream\nendobj\n');
 const content='q\n792 0 0 528 0 0 cm\n/Im0 Do\nQ\n';obj(5,`<< /Length ${enc.encode(content).length} >>\nstream\n${content}endstream`);
 const start=pos;put('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');put(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});
}
window.SunlightSample={download};
})();
