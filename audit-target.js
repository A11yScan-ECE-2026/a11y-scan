const {isIP} = require('node:net')
function auditOrigin(target, env = process.env) {
  const url = new URL(target)
  const host = url.hostname
  const demo = url.origin === 'http://test-site'
  const domain = host.length <= 253 && host.includes('.') && !isIP(host) &&
    host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
    !/\.(local|internal|localhost|lan|home|invalid|test)$/.test(host)
  const configured = (env.AUDIT_ALLOWED_ORIGINS || 'http://test-site').split(',').map(s=>s.trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port ||
      !(demo || (domain && (env.PUBLIC_AUDITS === '1' || configured.includes(url.origin))))) {
    throw new Error('Utilisez un domaine web public en HTTP ou HTTPS, sans identifiants ni port personnalisé.')
  }
  return url.origin
}
module.exports = auditOrigin
