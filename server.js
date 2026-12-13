const express=require('express')
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto')
const derive=require('node:util').promisify(scrypt)
const openBilling=require('./billing')
const {openAudits,limitsFor,plans}=require('./audits')
const simulation=require('./audit-queue')
const token=()=>randomBytes(32).toString('hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
function create(file='data/app.sqlite',scan=require('./scan'),env=process.env,queue=simulation,makeStripe){
 const app=express()
 const origin=env.APP_URL||'http://localhost:3000'
 const db=new DatabaseSync(file)
 app.locals.db=db
 db.exec(`
 PRAGMA busy_timeout = 5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash TEXT,customer TEXT UNIQUE,pro INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT);
 CREATE TABLE IF NOT EXISTS audits(id INTEGER PRIMARY KEY,project INTEGER,uid INTEGER,period TEXT,score INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
 `)
 const sql=q=>db.prepare(q)
 const audits=openAudits(db)
 const billing=openBilling(db,env,origin,makeStripe)
 if(queue===simulation){
  for(const job of audits.resumeSimulation()) queue.enqueue(job,audits.updates(job.auditId))
 }
 if(queue.resume){
  for(const job of audits.pendingWorker()) {
   queue.resume(job,audits.updates(job.auditId)).catch(()=>{
    audits.fail(job.auditId,'L’audit n’a pas pu être repris.',true)
   })
  }
 }
 app.disable('x-powered-by')
 app.use(express.static('public'))
 app.use('/dashboard',express.static('frontend/dist'))
 app.post('/api/webhook',billing.webhook)
 app.use(require('cookie-parser')())
 app.use((req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(req.method==='POST'&&(!req.is('application/json')||(req.get('origin')&&req.get('origin')!==origin)))return res.sendStatus(403)
  next()
 },express.json({limit:'200kb'}))
 const limiter=require('express-rate-limit').rateLimit({windowMs:60000,limit:20})
 app.post(['/api/register','/api/login'],limiter,async(req,res)=>{
  const email=String(req.body?.email||'').trim().toLowerCase(),pass=req.body?.password
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>254||typeof pass!=='string'||pass.length<10||pass.length>128)return res.sendStatus(400)
  const register=req.path==='/api/register'
  const u=sql('SELECT * FROM users WHERE email=?').get(email)
  const salt=register?token():u?.salt||token()
  const hash=await derive(pass,salt,64)
  let id
  if(register){
   const r=sql('INSERT OR IGNORE INTO users(email,salt,hash) VALUES(?,?,?)').run(email,salt,hash.toString('hex'))
   if(!r.changes)return res.sendStatus(409)
   id=r.lastInsertRowid
  }else{
   if(!u||!timingSafeEqual(hash,Buffer.from(u.hash,'hex')))return res.sendStatus(401)
   id=u.id
  }
  const sid=token(),life=86400000
  sql('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(sid),id,Date.now()+life)
  res.cookie('sid',sid,{httpOnly:true,sameSite:'strict',secure:origin.startsWith('https:'),maxAge:life}).json({email})
 })
 app.use((req,res,next)=>{
  const sid=req.cookies.sid
  if(typeof sid!=='string')return res.sendStatus(401)
  const u=sql('SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE key=? AND expires>?').get(digest(sid),Date.now())
  if(!u)return res.sendStatus(401)
  req.user=u
  next()
 })
 app.post('/api/logout',(req,res)=>{
  sql('DELETE FROM sessions WHERE key=?').run(digest(req.cookies.sid))
  res.clearCookie('sid').sendStatus(204)
 })
 app.get('/api/me',(req,res)=>{
  const {email,id,pro}=req.user
  const limits=limitsFor(req.user)
  res.json({email,pro,used:audits.usage(id),limit:limits.audits,limits,stripe:billing.enabled,auditMode:queue.mode,
   projects:sql('SELECT id,name FROM projects WHERE uid=?').all(id),
   pending:sql("SELECT id AS auditId, project AS projectId, url, status, progress FROM audits WHERE uid=? AND mode!='html' AND status IN ('queued','running')").all(id),
   history:sql(`SELECT audits.id AS auditId, project AS projectId, name, url, score, created, status, mode
    FROM audits JOIN projects ON project=projects.id AND projects.uid=audits.uid
    WHERE audits.uid=? AND status='completed' AND score IS NOT NULL ORDER BY audits.id DESC LIMIT 100`).all(id)})
 })
 app.post('/api/projects',(req,res)=>{
  const name=typeof req.body?.name==='string'?req.body.name.trim():''
  if(!name||name.length>80)return res.sendStatus(400)
  const project=sql(`INSERT INTO projects(uid,name)
    SELECT id,? FROM users WHERE id=? AND (SELECT count(*) FROM projects WHERE uid=users.id)
    < CASE WHEN pro THEN ? ELSE ? END RETURNING id`).get(name,req.user.id,plans.pro.projects,plans.free.projects)
  if(!project)return res.sendStatus(403)
  res.status(201).json(project)
 })
 let busy=false
 app.post('/api/audits',async(req,res)=>{
  const {project,html,url}=req.body||{},id=req.user.id
  const local=html!==undefined
  const target=local?null:parseAuditUrl(url)
  if(!Number.isSafeInteger(project)||project<1||
   (local?(url!==undefined||typeof html!=='string'||!html.trim()):!target))return res.sendStatus(400)
  if(!sql('SELECT id FROM projects WHERE uid=? AND id=?').get(id,project))return res.sendStatus(404)
  if(local&&busy)return res.sendStatus(503)
  if(!local&&queue.validate){
   try{queue.validate(target)}
   catch(error){return res.status(403).json({error:error.message})}
  }
  const job=audits.reserve(id,project,local?'html':queue.mode,target)
  if(!job)return res.sendStatus(429)
  const {auditId,status}=job
  const updates=audits.updates(auditId)
  if(!local){
   try{await queue.enqueue({auditId,projectId:project,url:target,maxPages:job.maxPages},updates)}
   catch{
    const message='La mise en file a échoué. Le crédit a été restitué.'
    audits.fail(auditId,message,true)
    return res.status(503).json({auditId,status:'failed',error:message})
   }
   return res.location('/api/audits/'+auditId).status(202).json({auditId,status})
  }
  busy=true
  try{
   const result=await scan(html)
   updates.complete(result)
   res.json(result)
  }catch(err){audits.fail(auditId,'L’analyse HTML a échoué.',true);throw err}
  finally{busy=false}
 })
 app.get('/api/audits/:id',(req,res)=>{
  const auditId=Number(req.params.id)
  if(!/^[1-9]\d*$/.test(req.params.id)||!Number.isSafeInteger(auditId))return res.sendStatus(400)
  const audit=audits.detail(auditId,req.user.id)
  if(!audit)return res.sendStatus(404)
  res.json(audit)
 })
 app.post(['/api/checkout','/api/portal'],billing.createSession)
 app.use((err,req,res,next)=>res.sendStatus(err.status===413?413:err.status===400?400:500))
 return app
}
function parseAuditUrl(value){
 if(typeof value!=='string'||value.length>2048||!/^https?:\/\/[^/\\\s]/i.test(value)||/[\s\\]/.test(value))return null
 try{
  const url=new URL(value)
  if(url.username||url.password)return null
  url.hash=''
  return url.href
 }catch{return null}
}
if(require.main===module){
 require('fs').mkdirSync('data',{recursive:true})
 const queue=process.env.REDIS_URL?require('./worker-queue')(process.env):{
  mode:'offline',validate(){throw Error('Démarrez Docker Compose pour analyser une URL.')}
 }
 const server=create(undefined,undefined,process.env,queue).listen(Number(process.env.PORT||3000),process.env.BIND||'127.0.0.1',()=>{
  console.log(process.env.APP_URL||'http://localhost:3000')
 })
 if(queue.close) for(const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{
  server.close()
  await queue.close()
  process.exit(0)
 })
}
module.exports=create
