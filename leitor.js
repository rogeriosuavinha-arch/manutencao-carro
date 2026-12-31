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
 const T=L.join(' ');r.comb=/ETANOL|ALCOOL|\bETAN/.test(T)?'Etanol':/GASOL/.test(T)?'Gasolina':undefined;if(!r.comb)delete r.comb;
 return r}
// Cinza, tamanho padrão e fundo uniforme: tira sombra e papel amarelado antes de ler.
async function prepara(f){const b=await createImageBitmap(f),k=Math.min(3,1700/Math.min(b.width,b.height*.8),2600/Math.max(b.width,b.height)),w=Math.round(b.width*k),h=Math.round(b.height*k),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(b,0,0,w,h);b.close?.();
 const I=x.getImageData(0,0,w,h),d=I.data,g=new Float32Array(w*h),S=new Float64Array((w+1)*(h+1));for(let i=0;i<g.length;i++)g[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
 for(let y=0;y<h;y++){let s=0;for(let i=0;i<w;i++){s+=g[y*w+i];S[(y+1)*(w+1)+i+1]=S[y*(w+1)+i+1]+s}}
 const R=Math.round(w/28);for(let y=0;y<h;y++){const a=Math.max(0,y-R),e=Math.min(h,y+R+1);for(let i=0;i<w;i++){const l=Math.max(0,i-R),r=Math.min(w,i+R+1),m=(S[e*(w+1)+r]-S[a*(w+1)+r]-S[e*(w+1)+l]+S[a*(w+1)+l])/((e-a)*(r-l)),v=Math.max(0,Math.min(255,(g[y*w+i]/m-.55)*255/.4)),q=(y*w+i)*4;d[q]=d[q+1]=d[q+2]=v}}
 x.putImageData(I,0,0);return c}
let lib;const carrega=()=>lib||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>{lib=null;s.remove();no(Error('rede'))};document.head.append(s)});
// Acha o papel (maior mancha clara) e recorta: numa foto comum, o fundo atrapalha a leitura.
function recorta(b){const k=360/Math.max(b.width,b.height),w=Math.round(b.width*k),h=Math.round(b.height*k),n=w*h,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,w,h);
 const d=x.getImageData(0,0,w,h).data,g=new Uint8Array(n),H=new Float64Array(256);for(let i=0;i<n;i++){g[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];H[g[i]]++}
 let s=0,sb=0,wb=0,mx=0,t=0;for(let i=0;i<256;i++)s+=i*H[i];for(let i=0;i<256;i++){wb+=H[i];if(!wb||wb===n)continue;sb+=i*H[i];const v=wb*(n-wb)*(sb/wb-(s-sb)/(n-wb))**2;if(v>mx){mx=v;t=i}}
 const m=new Uint8Array(n);let M=[];for(let i=0;i<n;i++){if(m[i]||g[i]<=t)continue;const q=[i];m[i]=1;for(let j=0;j<q.length;j++){const p=q[j],a=p%w;for(const z of[a?p-1:-1,a<w-1?p+1:-1,p-w,p+w])if(z>=0&&z<n&&!m[z]&&g[z]>t){m[z]=1;q.push(z)}}if(q.length>M.length)M=q}
 let R=null;for(let a=-30;a<=30;a++){const C=Math.cos(a*Math.PI/180),S=Math.sin(a*Math.PI/180);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of M){const X=p%w,Y=p/w|0,u=X*C+Y*S,v=Y*C-X*S;x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)}const A=(x1-x0)*(y1-y0);if(!R||A<R.A)R={A,a:a*Math.PI/180,x0:x0/k,x1:x1/k,y0:y0/k,y1:y1/k}}
 const o=document.createElement('canvas');if(!R||M.length/n<.06||M.length/n>.8||M.length/R.A<.6){o.width=b.width;o.height=b.height;o.getContext('2d').drawImage(b,0,0);return o}
 o.width=Math.round(R.x1-R.x0);o.height=Math.round(R.y1-R.y0);const y=o.getContext('2d');y.translate(-R.x0,-R.y0);y.rotate(-R.a);y.drawImage(b,0,0);return o}
// Um dígito trocado (5 por 8, 0 por 8) é o erro comum. Litros x preço por litro tem de dar o total: só vale o total que fecha a conta.
function confere(textos){const Q=new Map,P=new Map,V=new Map,soma=(m,k)=>m.set(k,(m.get(k)||0)+1);
 for(const t of textos)for(const l0 of t.toUpperCase().split('\n')){const l=l0.replace(/(\d)\s*([,.])\s*(?=\d)/g,'$1$2').replace(/\d{2}[\/.-]\d{2}[\/.-]\d{2,4}/g,' ');if(/DESCONTO|TROCO|LEI |FEDERAL|TRIBUT/.test(l))continue;
  for(const m of l.matchAll(/(?<![\d,.])(\d{1,4})[,.](\d{2,3})(?![\d,.])/g)){const v=+(m[1]+'.'+m[2]);if(m[2].length===3&&v>=1&&v<=100)soma(Q,v);if(v>=2&&v<=12)soma(P,v);if(m[2].length===2&&v>=5&&v<=2000)soma(V,v)}}
 const dif=(a,b)=>{const x=a.toFixed(2),y=b.toFixed(2);if(x.length!==y.length)return 9;let n=0;for(let i=0;i<x.length;i++)n+=x[i]!==y[i];return n},R=[];
 for(const[q,a]of Q)for(const[p,b]of P){if(q===p)continue;const c=Math.round(q*p*100)/100;let igual=0,perto=0;for(const[v,n]of V){if(Math.abs(v-c)<.015)igual+=n;else if(dif(v,c)===1)perto+=n}if(igual||perto>1)R.push({litros:q,total:c,n:igual*10+perto+Math.min(a,b)*2,igual})}
 R.sort((a,b)=>b.n-a.n);if(!R[0]||R[1]&&R[1].n===R[0].n&&R[1].total!==R[0].total)return null;
 const t=[...V.keys()].find(v=>Math.abs(v-R[0].total)<.015);return{litros:R[0].litros,total:t??R[0].total}}
const muda=(c,W)=>{const o=document.createElement('canvas');o.width=W;o.height=Math.round(c.height*W/c.width);const x=o.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,W,o.height);return o};
async function le(f,hoje){await carrega();const u=new URL('ocr/',location.href).href,b=await createImageBitmap(f),c=await prepara(recorta(b));b.close?.();
 const w=await Tesseract.createWorker('por',1,{workerPath:u+'worker.min.js',corePath:u+'tesseract-core-simd-lstm.wasm.js',langPath:u.slice(0,-1),workerBlobURL:false});
 try{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});const T=[],E=[];let k=null;
  for(const W of[0,1000,1300]){const{data}=await w.recognize(W?muda(c,W):c,{rotateAuto:true});T.push(data.text);E.push(entende(data.text,hoje));k=confere(T);if(k)break}
  // Sem a conta para conferir, devolve o que mais se repetiu e marca como dúvida: a tela pede para comparar com o papel.
  const mais=c=>{const v=E.map(e=>e[c]).filter(x=>x!=null);return v.sort((a,b)=>v.filter(x=>x===b).length-v.filter(x=>x===a).length)[0]},r=k?{...k}:{litros:mais('litros'),total:mais('total'),duvida:true},perto=new Date(Date.parse(hoje)-7*864e5).toISOString().slice(0,10),d=E.map(e=>e.data).filter(x=>x>=perto),g=E.find(e=>e.comb);
  if(d[0])r.data=d.sort((a,b)=>d.filter(x=>x===b).length-d.filter(x=>x===a).length)[0];if(g)r.comb=g.comb;return{...r,texto:T.join('\n----\n')}}finally{w.terminate()}}
window.leitor={le,entende,confere};
})();
