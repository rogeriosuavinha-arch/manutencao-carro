// Lê o comprovante de abastecimento no próprio aparelho (Tesseract, pasta ocr/). A foto não sai daqui.
(()=>{
const num=s=>parseFloat(s.replace(/\s/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));
// Texto do comprovante -> {data,litros,total,comb}. Só devolve o que achou.
function entende(texto,hoje){
 const r={},L=texto.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split('\n').map(l=>l.replace(/(\d)\s*([,.])\s*(?=\d)/g,'$1$2').trim()).filter(Boolean);
 for(const l of L){const m=l.match(/(?:^|\D)(\d{2})[\/.-](\d{2})[\/.-](20\d{2}|\d{2})(?!\d)/);if(m){const a=m[3].length===2?'20'+m[3]:m[3],d=`${a}-${m[2]}-${m[1]}`,t=new Date(d+'T12:00:00Z');if(!isNaN(t)&&t.toISOString().slice(0,10)===d&&d<=hoje&&d>'2020'){r.data=d;break}}}
 const unit=/\/\s*(L|LT|LITRO)\b|P(RECO)?\.?\s*\/?\s*(UNIT|LITRO)|\bUNIT|POR LITRO/;
 let preco=null;for(const l of L){const m=unit.test(l)&&l.match(/(\d{1,2}[,.]\d{2,3})\s*\/\s*L/)||unit.test(l)&&l.match(/(?:UNIT\w*|LITRO|\/\s*LT?)\D{0,8}(\d{1,2}[,.]\d{2,3})(?!\d)/);if(m){preco=num(m[1].replace('.',','));break}}
 const lit=[];for(const l of L){for(const m of l.matchAll(/(?:^|[^\d,.])(\d{1,3}[,.]\d{1,3})\s*(?:L|LT|LTS|LITROS?|I)(?![A-Z\d])/g))lit.push([2,num(m[1].replace('.',','))]);const q=l.match(/(?:LITROS?|LTS?|QTDE?|QUANT\w*|VOL\w*)\s*(?:\(L\))?\s*[:.=-]?\s*(\d{1,3}[,.]\d{1,3})(?!\d)/);if(q&&!/PRECO|POR LITRO|\/\s*L/.test(l.slice(0,q.index+q[0].length)))lit.push([3,num(q[1].replace('.',','))])}
 const val=[];L.forEach((l,i)=>{if(/DESCONTO|TROCO|SALDO|LIMITE/.test(l))return;for(const m of l.matchAll(/(?:^|[^\d,.])((?:\d{1,3}\.)?\d{1,3}[,.]\d{2})(?![\d,.]|\s*(?:\/|L\b|LT|LITRO))/g)){const v=num(m[1].replace(/\.(\d{2})$/,',$1'));if(v<5||v>2000)continue;let p=0;if(/VALOR|TOTAL|PAGO|VENDA/.test(l))p+=3;else if(/VALOR|TOTAL/.test(L[i-1]||''))p+=2;if(/R\s?[$S8]/.test(l))p+=2;if(/LITRO|QTD|QUANT|UNIT|PRECO/.test(l))p-=3;val.push([p,v])}});
 const ok=(l,t)=>{const p=t/l;return p>=2&&p<=12};
 val.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);lit.sort((a,b)=>b[0]-a[0]);
 if(val.length&&val[0][0]>0)r.total=val[0][1];
 const cand=lit.map(x=>x[1]).filter(v=>v>=1&&v<=100);
 const bom=cand.find(v=>r.total&&ok(v,r.total)&&(!preco||Math.abs(v*preco-r.total)<Math.max(.1,r.total*.02)))??cand.find(v=>r.total&&ok(v,r.total))??(r.total?undefined:cand[0]);
 if(bom)r.litros=bom;
 const T=L.join(' ');r.comb=/ETANOL|ALCOOL|\bETAN/.test(T)?'Etanol':/GASOL/.test(T)?'Gasolina':/DIESEL/.test(T)?'Diesel':/\bGNV\b/.test(T)?'GNV':undefined;if(!r.comb)delete r.comb;
 return r}
// Cinza, tamanho padrão e fundo uniforme: tira sombra e papel amarelado antes de ler.
async function prepara(f){const b=await createImageBitmap(f),k=Math.min(3,1700/Math.min(b.width,b.height*.8),2600/Math.max(b.width,b.height)),w=Math.round(b.width*k),h=Math.round(b.height*k),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(b,0,0,w,h);b.close?.();
 const I=x.getImageData(0,0,w,h),d=I.data,g=new Float32Array(w*h),S=new Float64Array((w+1)*(h+1));for(let i=0;i<g.length;i++)g[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
 for(let y=0;y<h;y++){let s=0;for(let i=0;i<w;i++){s+=g[y*w+i];S[(y+1)*(w+1)+i+1]=S[y*(w+1)+i+1]+s}}
 const R=Math.round(w/28);for(let y=0;y<h;y++){const a=Math.max(0,y-R),e=Math.min(h,y+R+1);for(let i=0;i<w;i++){const l=Math.max(0,i-R),r=Math.min(w,i+R+1),m=(S[e*(w+1)+r]-S[a*(w+1)+r]-S[e*(w+1)+l]+S[a*(w+1)+l])/((e-a)*(r-l)),v=Math.max(0,Math.min(255,(g[y*w+i]/m-.55)*255/.4)),q=(y*w+i)*4;d[q]=d[q+1]=d[q+2]=v}}
 x.putImageData(I,0,0);return c}
let lib;const carrega=()=>lib||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>{lib=null;s.remove();no(Error('rede'))};document.head.append(s)});
async function le(f,hoje){await carrega();const u=new URL('ocr/',location.href).href,c=await prepara(f);
 const w=await Tesseract.createWorker('por',1,{workerPath:u+'worker.min.js',corePath:u+'tesseract-core-simd-lstm.wasm.js',langPath:u.slice(0,-1),workerBlobURL:false});
 try{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});const{data}=await w.recognize(c,{rotateAuto:true});return{...entende(data.text,hoje),texto:data.text}}finally{w.terminate()}}
window.leitor={le,entende};
})();
