const test=require('node:test'),assert=require('node:assert/strict'),create=require('./server')
async function serve(t,app){
 const server=app.listen(0,'127.0.0.1')
 await require('node:events').once(server,'listening')
 t.after(()=>{server.close();app.locals.db.close()})
 return function client(){
  let cookie=''
  return async function call(path,body,status=200,headers={}){
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined})
   assert.equal(r.status,status,path)
   if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
   if(r.headers.get('content-type')?.includes('json'))return r.json()
  }
 }
}
test('parcours client et contrôle des accès',async t=>{
 const client=await serve(t,create(':memory:',async h=>{if(h==='fail')throw Error();return {score:75}},{}))
 const call=client()
 const a={email:'a@example.org',password:'longtestpass'}
 await call('me',null,401)
 await call('register',a)
 await call('register',a,409)
 await call('projects',{name:'Premier'},201)
 await call('projects',{name:'Autre'},403)
 await call('audits',{project:1,html:'fail'},500)
 assert.equal((await call('me')).used,0)
 const body={project:1,html:'ok'}
 for(let i=0;i<3;i++)await call('audits',body)
 await call('audits',body,429)
 await call('checkout',{},503)
 await call('logout',{},204)
 await call('login',{...a,password:'autreMotDePasse'},401)
 await call('login',a)
 assert.equal((await call('me')).history.length,3)
 await call('register',{...a,email:'b@example.org'})
 await call('audits',body,404)
 assert.equal((await call('me')).history.length,0)
})

test('audit URL, isolation, refus de la file et réservation concurrente',async t=>{
 const jobs=[]
 const queue={mode:'worker',async enqueue(job,updates){
  if(job.url.endsWith('/refus'))throw Error('interne')
  jobs.push({job,updates})
 }}
 const client=await serve(t,create(':memory:',undefined,{},queue))
 const a=client(),b=client()
 const credentials={email:'a@example.org',password:'longtestpass'}
 await a('register',credentials)
 await b('register',{...credentials,email:'b@example.org'})
 const {id:project}=await a('projects',{name:'Premier'},201)
 const {id:otherProject}=await b('projects',{name:'Second'},201)
 const url='https://example.org/'
 for(const bad of ['ftp://example.org','https:///example.org','https://user@example.org','https://','javascript:alert(1)']){
  await a('audits',{project,url:bad},400)
 }
 await a('audits',{project,url,html:'demo'},400)
 await b('audits',{project,url},404)
 const refused=await a('audits',{project,url:url+'refus'},503)
 assert.equal(refused.status,'failed')
 assert.match(refused.error,/crédit/)
 assert.equal((await a('audits/'+refused.auditId)).status,'failed')
 assert.equal((await a('me')).used,0)
 const accepted=await a('audits',{project,url:url+'#fragment'},202)
 assert.equal(accepted.status,'queued')
 assert.equal((await a('me')).pending[0].auditId,accepted.auditId)
 assert.deepEqual((await b('me')).pending,[])
 const {job,updates}=jobs[0]
 assert.deepEqual(job,{auditId:accepted.auditId,projectId:project,url,maxPages:1})
 const path='audits/'+accepted.auditId
 await b(path,null,404)
 await client()(path,null,401)
 assert.equal((await a(path)).progress,0)
 assert.equal(updates.start(),true)
 updates.progress(60)
 updates.progress(30)
 assert.equal((await a(path)).status,'running')
 assert.equal((await a(path)).progress,60)
 const result={score:90,errors:[],pages:[{url,score:90,errors:[]}]}
 updates.complete(result)
 assert.deepEqual((await a(path)).result,result)
 assert.deepEqual((await a('me')).pending,[])
 assert.equal((await a('me')).history[0].url,url)
 assert.equal((await a(path)).progress,100)
 const bodies=await Promise.allSettled(Array.from({length:5},()=>a('audits',{project,url},202)))
 assert.equal(bodies.filter(entry=>entry.status==='fulfilled').length,2)
 for(const entry of bodies.filter(entry=>entry.status==='rejected'))assert.equal(entry.reason.actual,429)
 assert.equal((await a('me')).used,3)
 const other=await b('audits',{project:otherProject,url},202)
 await a('audits/'+other.auditId,null,404)
 assert.deepEqual((await b('me')).projects,[{id:otherProject,name:'Second'}])
 assert.equal((await b('me')).history.length,0)
 const otherUpdates=jobs.at(-1).updates
 assert.equal(otherUpdates.start(),true)
 otherUpdates.complete({...result,pages:[...result.pages,...result.pages]})
 const invalid=await b('audits/'+other.auditId)
 assert.equal(invalid.status,'failed')
 assert.equal(invalid.result,null)
 assert.match(invalid.error,/plafond de pages/)
 const malformed=await b('audits',{project:otherProject,url},202)
 const malformedUpdates=jobs.at(-1).updates
 assert.equal(malformedUpdates.start(),true)
 malformedUpdates.complete({...result,score:101})
 const malformedAudit=await b('audits/'+malformed.auditId)
 assert.equal(malformedAudit.status,'failed')
 assert.equal(malformedAudit.result,null)
 assert.match(malformedAudit.error,/format/)
})

test('migration SQLite et historique HTML existant',async t=>{
 const {DatabaseSync}=require('node:sqlite')
 const fs=require('node:fs')
 const directory=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'a11yscan-'))
 const file=require('node:path').join(directory,'old.sqlite')
 const legacy=new DatabaseSync(file)
 legacy.exec(`
  CREATE TABLE audits(id INTEGER PRIMARY KEY,project INTEGER,uid INTEGER,period TEXT,score INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
  INSERT INTO audits(project,uid,period,score) VALUES(1,1,strftime('%Y-%m','now'),75);
 `)
 legacy.close()
 const app=create(file,undefined,{})
 const client=await serve(t,app)
 t.after(()=>fs.rmSync(directory,{recursive:true}))
 const a=client()
 await a('register',{email:'test@example.org',password:'test-password'})
 await a('projects',{name:'Archive'},201)
 const profile=await a('me')
 assert.equal(profile.used,1)
 assert.equal(profile.history[0].score,75)
 const audit=await a('audits/1')
 assert.equal(audit.status,'completed')
 assert.equal(audit.mode,'html')
 assert.equal(audit.result,null)
})

test('reprise d’un audit simulé interrompu sans double débit',()=>{
 const app=create(':memory:',undefined,{})
 const db=app.locals.db
 try{
  db.exec("INSERT INTO users(id) VALUES(1); INSERT INTO projects(id,uid) VALUES(1,1)")
  const audits=require('./audits').openAudits(db)
  const job=audits.reserve(1,1,'simulation','https://example.org/')
  const updates=audits.updates(job.auditId)
  assert.equal(updates.start(),true)
  updates.progress(40)
  assert.equal(audits.resumeSimulation()[0].auditId,job.auditId)
  const queued=audits.detail(job.auditId,1)
  assert.equal(queued.status,'queued')
  assert.equal(queued.progress,0)
  assert.equal(audits.usage(1),1)
 }finally{db.close()}
})
test('clé de production refusée',()=>assert.throws(()=>create(':memory:',undefined,{STRIPE_SECRET_KEY:'sk_live_factice'})))

test('Stripe signé, doublons, quotas Pro et résiliation effective',async t=>{
 const Stripe=require('stripe')
 const env={STRIPE_SECRET_KEY:'sk_test_factice',STRIPE_PRICE_ID:'price_demo',STRIPE_WEBHOOK_SECRET:'whsec_factice'}
 const {webhooks}=new Stripe(env.STRIPE_SECRET_KEY)
 let checkout,creates=0,reads=0,offer=null,unavailable=false
 const stripe={
  webhooks,
  customers:{create:async()=>({id:'cus_a'})},
  checkout:{sessions:{
   list:async()=>({data:checkout?[checkout]:[]}),
   create:async options=>{
    creates++
    assert.equal(options.mode,'subscription')
    assert.deepEqual(options.line_items,[{price:env.STRIPE_PRICE_ID,quantity:1}])
    assert.match(options.success_url,/\?success$/)
    return checkout={metadata:options.metadata,url:'https://checkout.stripe.test/demo'}
   }
  }},
  billingPortal:{sessions:{create:async({customer})=>{
   assert.equal(customer,'cus_a')
   return {url:'https://billing.stripe.test/demo'}
  }}},
  subscriptions:{list:async({customer,price,status})=>{
   reads++
   assert.equal(customer,'cus_a')
   assert.equal(price,env.STRIPE_PRICE_ID)
   if(unavailable)throw Error('Stripe indisponible')
   return {data:offer?.status===status&&offer.price===price?[offer]:[]}
  }}
 }
 const jobs=[]
 const queue={mode:'worker',enqueue(job){jobs.push(job)}}
 const app=create(':memory:',undefined,env,queue,()=>stripe)
 const client=await serve(t,app)
 const a=client(),stripeRequest=client()
 const signed=(id,type,object={},livemode=false)=>{
  const body={id,type,livemode,data:{object:{customer:'cus_a',...object}}}
  const headers={'stripe-signature':webhooks.generateTestHeaderString({
   payload:JSON.stringify(body),secret:env.STRIPE_WEBHOOK_SECRET
  })}
  return (status=200)=>stripeRequest('webhook',body,status,headers)
 }
 await a('register',{email:'test@example.org',password:'test-password'})
 const {id:project}=await a('projects',{name:'Premier'},201)
 assert.deepEqual((await a('me')).limits,{projects:1,audits:3,pages:1})
 const sessions=await Promise.all([a('checkout',{}),a('checkout',{})])
 assert.deepEqual(sessions[0],sessions[1])
 assert.equal(creates,1)
 assert.equal((await a('portal',{})).url,'https://billing.stripe.test/demo')
 offer={status:'active',price:env.STRIPE_PRICE_ID}
 assert.equal((await a('me')).pro,0)
 await stripeRequest('webhook',{},400,{'stripe-signature':'invalide'})
 const malformed={id:'evt_incomplet',livemode:false}
 await stripeRequest('webhook',malformed,400,{'stripe-signature':webhooks.generateTestHeaderString({
  payload:JSON.stringify(malformed),secret:env.STRIPE_WEBHOOK_SECRET
 })})
 await signed('evt_live','customer.subscription.updated',{},true)(400)
 assert.equal((await a('me')).pro,0)
 const success=signed('evt_checkout','checkout.session.completed',{mode:'subscription'})
 unavailable=true
 await success(500)
 assert.equal((await a('me')).pro,0)
 unavailable=false
 await success()
 const readsAfterCheckout=reads
 await Promise.all([success(),success()])
 assert.equal(reads,readsAfterCheckout)
 assert.deepEqual((await a('me')).limits,{projects:10,audits:50,pages:25})
 for(let i=1;i<10;i++)await a('projects',{name:'Projet '+i},201)
 await a('projects',{name:'En trop'},403)
 for(let i=0;i<50;i++)await a('audits',{project,url:'https://example.org/'},202)
 assert.ok(jobs.every(job=>job.maxPages===25))
 await a('audits',{project,url:'https://example.org/'},429)
 offer.cancel_at_period_end=true
 await signed('evt_scheduled','customer.subscription.updated',offer)()
 assert.equal((await a('me')).pro,1)
 offer.status='canceled'
 await signed('evt_deleted','customer.subscription.deleted',offer)()
 await signed('evt_old','customer.subscription.created',{status:'active'})()
 await success()
 const profile=await a('me')
 assert.equal(profile.pro,0)
 assert.equal(profile.projects.length,10)
 assert.deepEqual(profile.limits,{projects:1,audits:3,pages:1})
 await a('projects',{name:'En trop'},403)
 await a('audits',{project,url:'https://example.org/'},429)
 offer={status:'active',price:'price_autre'}
 await signed('evt_price','customer.subscription.updated',offer)()
 assert.equal((await a('me')).pro,0)
})
