const { Queue, QueueEvents, Job } = require('bullmq')
const auditOrigin = require('./audit-target')

function openWorkerQueue(env) {
  const { hostname, port, password, username, pathname } = new URL(env.REDIS_URL)
  const connection = { host: hostname, port: Number(port || 6379), db: Number(pathname.slice(1) || 0),
    username: username || undefined, password: password ? decodeURIComponent(password) : undefined,
    connectTimeout: 2500, maxRetriesPerRequest: 1, enableOfflineQueue: false }
  const jobPrefix = env.AUDIT_JOB_PREFIX || 'audit-'
  const name = env.AUDIT_QUEUE || 'audits'
  const queue = new Queue(name, { connection })
  const events = new QueueEvents(name, { connection: { ...connection, enableOfflineQueue: true, maxRetriesPerRequest: null } })
  for (const resource of [queue, events]) resource.on('error', error => console.error('[audit queue]', error.message))

  async function track(job, updates) {
    let checking = false
    const refresh = async () => {
      if (checking) return
      checking = true
      try {
        const current = await Job.fromId(queue, job.id)
        if (typeof current?.progress === 'number' && current.progress > 0) {
          updates.start()
          updates.progress(current.progress)
        }
      } catch {
        // waitUntilFinished reste responsable de l’état final.
      } finally {
        checking = false
      }
    }
    const timer = setInterval(refresh, 450)
    timer.unref()
    try {
      const result = await job.waitUntilFinished(events, 240000)
      updates.start()
      updates.complete(result)
    } catch (error) {
      console.error('[audit]', job.id, error.message)
      const reason = error.message
      const safe = /^(Page indisponible \(HTTP \d{3}\)\.|Accès refusé par robots.txt\.|Lecture de robots.txt impossible\.|Redirection non autorisée.*|Domaine sans adresse IPv4 publique autorisée\.|Délai de chargement dépassé\.|Page HTML inaccessible\.)$/
      updates.fail(safe.test(reason) ? reason : 'Site indisponible. Vérifiez le domaine et sa connexion HTTPS.')
    } finally {
      clearInterval(timer)
    }
  }

  return {
    mode: 'worker',
    validate(url) { auditOrigin(url, env) },
    async enqueue(input, updates) {
      await queue.waitUntilReady()
      const job = await queue.add('site-audit', input, {
        jobId: jobPrefix + input.auditId,
        removeOnComplete: { age: 3600, count: 100 },
        removeOnFail: { age: 3600, count: 100 },
      })
      void track(job, updates)
    },
    async resume(input, updates) {
      const job = await Job.fromId(queue, jobPrefix + input.auditId)
      if (!job) throw Error('Travail absent de la file')
      void track(job, updates)
    },
    async close() {
      await Promise.all([events.close(), queue.close()])
    },
  }
}
module.exports = openWorkerQueue
