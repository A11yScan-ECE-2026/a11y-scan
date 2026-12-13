function auditOrigin(target, env = process.env) {
  const url = new URL(target)
  const origins = (env.AUDIT_ALLOWED_ORIGINS || 'http://test-site').split(',')
    .map(value => value.trim()).filter(Boolean)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      !origins.includes(url.origin)) {
    throw new Error('Ce site ne figure pas parmi les origines autorisées pour cette démo.')
  }
  return url.origin
}
module.exports = auditOrigin
