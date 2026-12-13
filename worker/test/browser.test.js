
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {chromium} from 'playwright'
import {crawl} from '../src/crawler.js'
import {config} from '../src/config.js'

test('Chromium rend le JS, limite la profondeur et signale les échecs',async t=>{
  const server=http.createServer((req,res)=>{
    if(req.url==='/robots.txt') return res.end('User-agent: *\nDisallow: /private')
    if(req.url==='/missing') return res.writeHead(404).end()
    if(req.url==='/redirect') return res.writeHead(302,{Location:'/'}).end()
    res.setHeader('content-type','text/html')
    if(req.url==='/slow') return res.end('<script src="/delay"></script>')
    if(req.url==='/delay') return setTimeout(()=>res.end(),500)
    res.end('<title>Initial</title><script>document.title="Dynamique"</script><a href="/next">Suite</a>')
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  t.after(()=>browser.close())
  const origin='http://127.0.0.1:'+server.address().port
  async function visit(path){
    const context=await browser.newContext()
    try{
      return await crawl({context,startUrl:origin+path,maxPages:3,maxDepth:0,
        onPage:async(page,url)=>{assert.equal(await page.title(),'Dynamique');assert.equal(url,origin+'/')}})
    }finally{await context.close()}
  }
  const ok=await visit('/redirect')
  assert.deepEqual(ok.errors,[])
  assert.equal(ok.analyzed,1)
  assert.match((await visit('/missing')).errors[0].error,/404/)
  assert.equal((await visit('/private')).skippedByRobots.length,1)
  config.pageTimeoutMs=100
  assert.match((await visit('/slow')).errors[0].error,/Délai/)
})
