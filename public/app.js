const el=id=>document.getElementById(id)
const source=el('source')
let demo,previous
fetch('/demo.txt').then(r=>r.text()).then(s=>{source.value=demo=s})
el('reset').onclick=()=>{source.value=demo;previous=undefined;el('results').replaceChildren();el('status').textContent='';el('print').hidden=true}
el('fix').onclick=()=>{source.value=source.value.replace('<img width="180"','<img alt="Sommet de montagne" width="180"');el('status').textContent='Relance l’audit pour comparer.'}
el('print').onclick=()=>window.print()
el('run').onclick=async()=>{
 if(!el('projects').value){el('status').textContent='Crée un projet avant de lancer un audit.';return}
 el('run').disabled=true
 el('status').textContent='Analyse en cours…'
 el('results').replaceChildren()
 el('print').hidden=true
 try{
  const res=await fetch('/api/audits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:Number(el('projects').value),html:source.value})})
  if(!res.ok)throw Error(reason(res.status))
  const {score,errors}=await res.json()
  el('status').textContent=score+'/100 · '+errors.length+' points à vérifier'+(previous===undefined?'':' · Précédent '+previous+'/100')
  previous=score;await refresh()
  el('print').hidden=false
  renderIssues(errors)
 }catch(err){el('status').textContent=err.message}
 finally{el('run').disabled=false}
}
function renderIssues(errors,target=el('results')){
 target.replaceChildren()
 for(const item of errors){
  const card=document.createElement('article')
  function add(tag,text){const node=document.createElement(tag);node.textContent=text;card.append(node);return node}
  add('b','WCAG '+item.wcag+' · '+(item.weight===10?'Priorité haute':'Priorité moyenne'))
  add('h3',item.fix)
  add('code',item.css)
  add('code',item.html)
  if(item.image){const img=add('img','');img.alt='Zone signalée pour '+item.css;img.src='data:image/jpeg;base64,'+item.image}
  target.append(card)
 }
}
function reason(code){
 return ({400:'Vérifie les champs.',401:'Identifiants incorrects ou session expirée.',403:'Limite de projets atteinte ou origine invalide.',404:'Projet ou audit introuvable.',409:'Adresse déjà utilisée.',429:'Quota mensuel atteint.',503:'Service indisponible.'})[code]||'Opération impossible.'
}
async function request(path,data){
 const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!r.ok){
  const details=r.headers.get('content-type')?.includes('application/json')?await r.json():null
  if(r.status===429 && ['login','register'].includes(path))throw Error('Trop de tentatives. Réessayez dans une minute.')
  throw Error(details?.error||reason(r.status))
 }
 if(r.status!==204)return r.json()
}
async function refresh(){
 const m=await request('me')
 el('auth').hidden=true
 el('dashboard').hidden=false
 document.querySelector('main').hidden=false
 el('account').textContent=m.email+' · '+(m.pro?'Pro':'Gratuit')+' · '+m.used+'/'+m.limit+' audits ce mois'
 el('billing').textContent=(m.stripe?'Abonnement Stripe en mode test':'Stripe test à configurer')+
  ' · '+m.limits.projects+' projet(s), '+m.limits.pages+' page(s) par audit'
 if(m.stripe&&!m.pro&&new URLSearchParams(location.search).has('success')){
  el('billing').textContent+=' · Confirmation Stripe en attente. Actualise la page dans quelques secondes.'
 }
 el('audit-mode').textContent=m.auditMode==='simulation'?
  'Simulation locale. Aucun site n’est visité. Le résultat est fictif.':'L’audit est traité en arrière-plan.'
 el('checkout').hidden=!m.stripe||!!m.pro
 el('portal').hidden=!m.stripe
 const list=el('projects'),old=list.value
 list.replaceChildren(...m.projects.map(p=>new Option(p.name,p.id)))
 if(old)list.value=old
 el('url-audit').hidden=!m.projects.length
 el('html').hidden=!m.projects.length
 el('checkout').hidden=!!m.pro
 el('checkout').disabled=!m.stripe
 el('billing').textContent+=' · Pro offre 10 projets, 50 audits par mois et 25 pages par audit.'
 if(location.hash==='#new')el('name').focus()
 el('history').replaceChildren(...m.history.map(h=>{
  const li=document.createElement('li')
  li.textContent=h.created+' UTC · '+h.name+' · '+h.score+'/100'+(h.mode==='simulation'?' (simulation)':'')
  const link=document.createElement('a')
  link.href='/dashboard/?audit='+h.auditId
  link.textContent=' Ouvrir '+(h.url||'le rapport HTML')
  li.append(link)
  return li
 }))
}
function handle(id,event,action){
 el(id)[event]=async e=>{
  e.preventDefault()
  el('message').textContent=''
  try{await action(e)}catch(err){el('message').textContent=err.message}
 }
}
handle('auth','onsubmit',async e=>{
 await request(e.submitter.id,{email:el('email').value,password:el('password').value})
 el('password').value=''
 await refresh()
})
handle('new','onsubmit',async()=>{
 const p=await request('projects',{name:el('name').value})
 await refresh()
 el('url').focus()
 el('projects').value=p.id
 el('name').value=''
 el('reset').click()
})
el('projects').onchange=()=>el('reset').click()
el('url-audit').onsubmit=async e=>{
 e.preventDefault()
 const button=el('run-url'),status=document.createElement('span'),issues=document.createElement('div')
 status.style.display='block'
 el('url-status').prepend(status)
 el('url-results').replaceChildren(issues)
 const url=el('url').value
 issues.replaceChildren()
 const project=Number(el('projects').value)
 if(!project){status.textContent='Crée un projet avant de lancer un audit.';return}
 button.disabled=true
 try{
  const {auditId}=await request('audits',{project,url})
  button.disabled=false
  if(el('url').value===url)el('url').value=''
  monitor(auditId,url,status,issues)
 }catch(err){status.textContent=err.message;button.disabled=false}
}
async function monitor(auditId,url,status,issues){
 try{
  const labels={queued:'En file',running:'En cours',completed:'Terminé',failed:'Échec'}
  let audit
  do{
   audit=await request('audits/'+auditId)
   const mode=audit.mode==='simulation'?' (simulation)':''
   status.textContent='#'+auditId+' · '+url+' · '+labels[audit.status]+mode+' · '+audit.progress+' %'
   if(audit.status==='queued'||audit.status==='running')await new Promise(resolve=>setTimeout(resolve,300))
   else break
  }while(true)
  if(audit.error)status.textContent+=' · '+audit.error
  if(audit.result){
   if(audit.score!==null)status.textContent+=' · '+audit.score+'/100'
   renderIssues(audit.result.pages?.flatMap(page=>page.errors)||audit.result.errors||[],issues)
   const link=document.createElement("a");link.href="/dashboard/?audit="+auditId;link.textContent="Voir les captures et exporter le PDF →";status.append(document.createElement("br"),link)
  }
  await refresh()
 }catch(err){status.textContent=err.message}

}
handle('logout','onclick',async()=>{await request('logout',{});location.reload()})
for(const id of ['checkout','portal'])handle(id,'onclick',async()=>location.assign((await request(id,{})).url))
refresh().catch(()=>{})
