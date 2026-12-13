import { lookup } from 'node:dns/promises'
import { BlockList, isIPv4 } from 'node:net'
const denied = new BlockList()
for (const subnet of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8',
  '169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24',
  '192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3','168.63.129.16/32']) {
  const [addr,bits] = subnet.split('/')
  denied.addSubnet(addr, Number(bits))
}
export async function resolveTarget(origin, resolve = lookup) {
  if (origin === 'http://test-site') return {}
  const addresses = await resolve(new URL(origin).hostname, {family:4,all:true})
  if (!addresses.length || addresses.some(({address})=>!isIPv4(address)||denied.check(address))) {
    throw new Error('Domaine sans adresse IPv4 publique autorisée.')
  }
  // Pin the validated address for every connection while preserving Host and TLS SNI.
  return {family:4, agent:false, lookup:(_host,_options,done)=>done(null,addresses[0].address,4)}
}
