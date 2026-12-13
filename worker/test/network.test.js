import test from 'node:test'
import assert from 'node:assert/strict'
import origin from '../../audit-target.js'
import {resolveTarget} from '../src/network.js'
test('public domains and demo only',()=>{
  const env={PUBLIC_AUDITS:'1'}
  assert.equal(origin('https://example.org/a',env),'https://example.org')
  assert.equal(origin('http://test-site/',env),'http://test-site')
  for(const s of ['http://127.1','http://[::1]','https://a:b@example.org','https://example.org:8080','http://redis']) assert.throws(()=>origin(s,env))
})
test('reject mixed DNS and pin public IPv4',async()=>{
  for(const address of ['127.0.0.1','10.5.0.1','169.254.169.254','192.168.10.2','172.19.1.1','0.0.0.0','::1']) {
    await assert.rejects(resolveTarget('https://example.org',async()=>[{address},{address:'93.184.216.34'}]))
  }
  const opts=await resolveTarget('https://example.org',async()=>[{address:'93.184.216.34'}])
  opts.lookup('example.org',{},(err,ip)=>assert.equal(ip,'93.184.216.34'))
})
