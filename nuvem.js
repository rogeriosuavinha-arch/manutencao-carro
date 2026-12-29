// Liga a página ao Supabase: login, dados, anexos e download. A chave abaixo é pública por natureza;
// quem protege os dados são as regras do banco, que só liberam o e-mail do dono.
(()=>{
const URL_='https://yccdamboesomhlssfiqe.supabase.co',CHAVE='sb_publishable_Ja-NV0hzVSlpOrvkxWNK-A_6qwn8W5R';
const sb=supabase.createClient(URL_,CHAVE),aqui=location.origin+location.pathname,$=i=>document.getElementById(i);
let entrou,recupera=/type=recovery/.test(location.hash),aberto=false;window.entrou=new Promise(r=>entrou=r);

// ---- login
const tela=$('login'),diz=(t,ruim)=>{$('lMsg').textContent=t;$('lMsg').hidden=!t;$('lMsg').classList.toggle('e',!!ruim)};
let modo='entrar';
const TX={entrar:['Entrar','Entrar'],criar:['Criar meu acesso','Criar acesso'],esqueci:['Recuperar senha','Enviar e-mail'],nova:['Escolher nova senha','Salvar senha']};
function vai(m){modo=m;diz('');$('lT').textContent=TX[m][0];$('lOk').textContent=TX[m][1];$('lEmL').hidden=m==='nova';$('lSeL').hidden=m==='esqueci';$('lSe').autocomplete=m==='entrar'?'current-password':'new-password';
 $('lCriar').hidden=m!=='entrar';$('lEsq').hidden=m!=='entrar';$('lVolta').hidden=m==='entrar'||m==='nova'}
const mostra=m=>{document.body.classList.add('fora');tela.hidden=false;vai(m)};
const erroLogin=e=>({invalid_credentials:'E-mail ou senha incorretos.',email_not_confirmed:'Confirme o e-mail antes de entrar. Procure a mensagem na caixa de entrada e no spam.',weak_password:'Senha fraca. Use pelo menos 8 caracteres.',same_password:'Escolha uma senha diferente da anterior.',over_email_send_rate_limit:'Muitos e-mails enviados. Espere cerca de uma hora e tente de novo.',user_already_exists:'Este e-mail já tem acesso. Volte e entre com a senha.'}[e?.code]||'Não deu certo. Verifique a conexão e tente de novo.');
for(const[b,m]of[['lCriar','criar'],['lEsq','esqueci'],['lVolta','entrar']])$(b).onclick=()=>vai(m);
$('lForm').onsubmit=async ev=>{ev.preventDefault();ev.stopPropagation();const email=$('lEm').value.trim().toLowerCase(),password=$('lSe').value,b=$('lOk');if(b.disabled)return;
 if(modo!=='nova'&&!/^\S+@\S+\.\S+$/.test(email))return diz('Informe o e-mail.',1);if(modo!=='esqueci'&&password.length<(modo==='entrar'?1:8))return diz(modo==='entrar'?'Informe a senha.':'Use pelo menos 8 caracteres.',1);
 b.disabled=true;diz('');
 try{let r;
  if(modo==='entrar')r=await sb.auth.signInWithPassword({email,password});
  else if(modo==='criar')r=await sb.auth.signUp({email,password,options:{emailRedirectTo:aqui}});
  else if(modo==='esqueci')r=await sb.auth.resetPasswordForEmail(email,{redirectTo:aqui});
  else r=await sb.auth.updateUser({password});
  if(r.error)throw r.error;$('lSe').value='';
  if(modo==='criar'&&!r.data.session){vai('entrar');diz('Enviamos um e-mail de confirmação. Abra o link dele e depois entre aqui.')}
  else if(modo==='esqueci'){vai('entrar');diz('Se este e-mail tiver acesso, você vai receber um link para trocar a senha.')}
  else{recupera=false;await abre()}
 }catch(e){diz(erroLogin(e),1)}finally{b.disabled=false}};
$('bSair').onclick=async()=>{await sb.auth.signOut({scope:'local'});location.replace(aqui)};
sb.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY'){recupera=true;mostra('nova')}if(ev==='SIGNED_OUT'&&aberto)location.replace(aqui)});

// ---- dados: tudo fica em memória e é relido ao voltar para a página
const T=()=>sb.from('documentos'),M=new Map(),ouv=new Set();
const falha=(e)=>{throw Object.assign(new Error(e?.message||'erro'),{code:e?.code||''})};
async function le(){const{data,error}=await T().select('colecao,id,dados').limit(5000);if(error)falha(error);M.clear();for(const d of data)M.set(d.colecao+'/'+d.id,d.dados)}
const avisaTodos=()=>{for(const f of ouv)f()};
const meta={fromCache:false};
const doc=cam=>{const i=cam.indexOf('/'),c=cam.slice(0,i),id=cam.slice(i+1);return{id,
 async set(v){const dados=JSON.parse(JSON.stringify(v));const{error}=await T().upsert({colecao:c,id,dados});if(error)falha(error);M.set(cam,dados);avisaTodos()},
 async delete(){const{data,error}=await T().delete().eq('colecao',c).eq('id',id).select('id');if(error)falha(error);if(!data.length&&M.has(cam)){await le();if(M.has(cam))falha()}M.delete(cam);avisaTodos()},
 onSnapshot(f){const g=()=>f({exists:M.has(cam),data:()=>structuredClone(M.get(cam)),metadata:meta});ouv.add(g);g();return()=>ouv.delete(g)}}};
const collection=c=>({doc:id=>doc(c+'/'+(id||crypto.randomUUID())),onSnapshot(f){const g=()=>{const docs=[...M].filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({id:k.slice(c.length+1),data:()=>structuredClone(v)}));f({docs,size:docs.length,metadata:meta})};ouv.add(g);g();return()=>ouv.delete(g)}});
const B=()=>sb.storage.from('anexos');
const assets={async upload(b){const id=crypto.randomUUID(),{error}=await B().upload(id,b,{contentType:b.type||'application/octet-stream'});if(error)falha(error);return{id,contentType:b.type}},
 async delete(id){const{error}=await B().remove([id]);if(error)falha(error)}};
window.urlAnexo=async id=>{const{data,error}=await B().createSignedUrl(id,3600);if(error)falha(error);return data.signedUrl};
const downloads={async save({filename,data,type='text/csv;charset=utf-8'}){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),2e4)}};
window.claude={use:async n=>({db:{doc,collection},assets,downloads}[n])};

// ---- cópia de segurança: um arquivo com todos os registros e anexos. Restaurar só acrescenta ou substitui, nunca apaga
const COLS=['config','planos','servicos','leituras','abastecimentos','despesas'],APP='manutencao-carro',FORA=['config/copia','config/email'],END=/^https:\/\/script\.google\.com\/(a\/)?macros\/(?:[\w.-]+\/)?s\/[\w-]+\/exec$/;
const lista=async()=>{const t=[];for(let i=0;;i+=100){const{data,error}=await B().list('',{limit:100,offset:i});if(error)falha(error);t.push(...data.filter(x=>x.id));if(data.length<100)return t}};
const b64=b=>new Promise((ok,no)=>{const l=new FileReader();l.onload=()=>ok(l.result.split(',')[1]||'');l.onerror=()=>no(l.error);l.readAsDataURL(b)});
window.copia={
 vale:u=>END.test(u),
 async monta(hoje,diz){await le();const documentos=[...M].filter(([k])=>!FORA.includes(k)).map(([k,dados])=>{const i=k.indexOf('/');return{colecao:k.slice(0,i),id:k.slice(i+1),dados}}),L=await lista(),anexos=[];
  for(const x of L){diz(`Baixando anexos: ${anexos.length+1} de ${L.length}…`);const{data,error}=await B().download(x.name);if(error)falha(error);anexos.push({id:x.name,tipo:x.metadata?.mimetype||data.type,dados:await b64(data)})}
  return{nome:`copia-manutencao-${hoje}.json`,texto:JSON.stringify({app:APP,versao:1,data:hoje,documentos,anexos}),registros:documentos.length,anexos:anexos.length}},
 async baixar(hoje,diz){const c=await this.monta(hoje,diz);await downloads.save({filename:c.nome,type:'application/json',data:c.texto});await doc('config/copia').set({data:hoje});return c},
 // envio por e-mail: um script na conta Google do dono recebe a cópia e manda para ele mesmo. A chave fica só no banco e no script
 async codigo(){let e=M.get('config/email');if(!e?.chave){e={chave:[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16).padStart(2,'0')).join('')};await doc('config/email').set(e)}
  return `// App Manutenção do carro: manda a cópia de segurança para o seu próprio e-mail e mantém o banco ativo.
// Não compartilhe este código: a chave abaixo é só sua.
const CHAVE = '${e.chave}';

// Execute esta função uma vez: ela liga a chamada automática ao banco, a cada 6 horas.
function ativar() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'manterAtivo').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('manterAtivo').timeBased().everyHours(6).create();
  const ok = manterAtivo();
  if (ok) avisa('Banco do carro: vigia ligado', 'Tudo certo. O banco respondeu, e a chamada automática está ligada. Você só recebe outro e-mail se ele parar de responder.');
  console.log(ok ? 'Tudo certo: vigia ligado.' : 'A chamada automática foi ligada, mas o banco não respondeu agora.');
}

function manterAtivo() {
  for (let i = 0; i < 3; i++) {
    if (i) Utilities.sleep(20000);
    try {
      const r = UrlFetchApp.fetch('${URL_}/rest/v1/rpc/ativo', { headers: { apikey: '${CHAVE}' }, muteHttpExceptions: true });
      if (r.getResponseCode() === 200 && r.getContentText().trim() === 'true') return true;
    } catch (x) {}
  }
  // no máximo um aviso por dia
  const p = PropertiesService.getScriptProperties(), dia = new Date().toDateString();
  if (p.getProperty('aviso') !== dia) {
    avisa('Atenção: o banco do carro não respondeu', 'O projeto pode ter sido pausado. Entre em https://supabase.com/dashboard, abra o projeto e, se ele estiver pausado, clique em Resume project. Seus dados não se perdem.');
    p.setProperty('aviso', dia);
  }
  return false;
}

function avisa(assunto, texto) {
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: assunto, body: texto });
}

function doPost(e) {
  const responde = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.chave !== CHAVE) return responde({ erro: 'chave' });
    if (JSON.parse(p.texto).app !== '${APP}') return responde({ erro: 'arquivo' });
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: 'Cópia de segurança do carro - ' + p.dia,
      body: 'Em anexo está a cópia de segurança com ' + p.registros + ' registros e ' + p.anexos + ' anexos.\\n\\n' +
        'O arquivo só serve para o app: não precisa abrir. Para trazer os dados de volta, baixe o anexo e, no app, ' +
        'toque em Cópia de segurança > Restaurar de um arquivo.',
      attachments: [Utilities.newBlob(p.texto, 'application/json', p.nome)]
    });
    return responde({ ok: true });
  } catch (x) {
    return responde({ erro: String(x) });
  }
}
`},
 async enviar(hoje,dia,diz,url){const e=M.get('config/email'),u=url||e?.url,no=m=>{throw{aviso:m}};if(!e?.chave||!END.test(u||''))no('Falta configurar o envio por e-mail.');
  const c=await this.monta(hoje,diz);if(new Blob([c.texto]).size>17e6)no('A cópia ficou grande demais para o e-mail. Use Baixar no aparelho.');diz('Enviando o e-mail…');
  let r;try{r=await(await fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',body:JSON.stringify({chave:e.chave,dia,nome:c.nome,texto:c.texto,registros:c.registros,anexos:c.anexos}),signal:AbortSignal.timeout(9e4)})).json()}catch{no('O Google não respondeu como esperado. Veja se o e-mail chegou antes de tentar de novo. Se não chegou, confira a internet e se o acesso do script está como "Qualquer pessoa".')}
  if(!r?.ok)no(r?.erro==='chave'?'O código colado no Google não é o deste app. Copie de novo e refaça a implantação.':/permiss|authoriz|autoriz/i.test(r?.erro)?'Falta dar ao código a permissão de enviar e-mail. No Google Apps Script, clique em Executar, autorize e marque todas as caixinhas.':`O Google recusou o envio. Motivo: ${String(r?.erro||'não informado').slice(0,200)}`);
  if(url)await doc('config/email').set({...e,url});await doc('config/copia').set({data:hoje});return c},
 abrir(t){let c;try{c=JSON.parse(t)}catch{return null}const ob=x=>x&&typeof x==='object'&&!Array.isArray(x);
  return ob(c)&&c.app===APP&&c.versao===1&&Array.isArray(c.documentos)&&c.documentos.length&&Array.isArray(c.anexos)&&c.documentos.every(d=>ob(d)&&COLS.includes(d.colecao)&&/^[\w-]{1,80}$/.test(d.id)&&ob(d.dados))&&c.anexos.every(a=>ob(a)&&/^[\w-]{1,80}$/.test(a.id)&&typeof a.dados==='string')?c:null},
 async restaurar(c,diz){const tem=new Set((await lista()).map(x=>x.name)),F=c.anexos.filter(a=>!tem.has(a.id));let n=0;
  for(const a of F){diz(`Enviando anexos: ${++n} de ${F.length}…`);const b=Uint8Array.from(atob(a.dados),x=>x.charCodeAt(0)),{error}=await B().upload(a.id,new Blob([b],{type:a.tipo}),{contentType:a.tipo||'application/octet-stream'});if(error)falha(error)}
  diz('Gravando os registros…');const{error}=await T().upsert(c.documentos.map(({colecao,id,dados})=>({colecao,id,dados})));if(error)falha(error);await le();avisaTodos()}};

async function abre(){
 try{await le()}catch{mostra('entrar');diz('Não foi possível carregar os dados. Verifique a conexão e tente de novo. Se continuar, o projeto do Supabase pode estar pausado.',1);return}
 if(!M.size){await sb.auth.signOut({scope:'local'});mostra('entrar');diz('Este e-mail não tem acesso aos dados deste app.',1);return}
 document.body.classList.remove('fora');tela.hidden=true;$('bSair').hidden=false;aberto=true;entrou()}
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&aberto&&!document.querySelector('dialog[open]'))try{await le();avisaTodos()}catch{}});
(async()=>{const{data}=await sb.auth.getSession();if(recupera&&data.session)return mostra('nova');if(data.session)await abre();else{mostra('entrar');if(/error_code=otp_expired/.test(location.hash))diz('Este link venceu ou já foi usado. Peça outro.',1)}})();
})();
