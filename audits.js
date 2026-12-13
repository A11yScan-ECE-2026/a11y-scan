const plans = {
  free: { projects: 1, audits: 3, pages: 1 },
  pro: { projects: 10, audits: 50, pages: 25 }
}

const period = () => new Date().toISOString().slice(0, 7)
const limitsFor = user => user.pro ? plans.pro : plans.free
const hasScore = report => Number.isInteger(report?.score) && report.score >= 0 && report.score <= 100
const hasIssues = report => Array.isArray(report?.errors) && report.errors.every(issue =>
  Number.isInteger(issue?.weight) && ['wcag', 'fix', 'css', 'html'].every(field => typeof issue[field] === 'string') &&
  (issue.image === undefined || typeof issue.image === 'string'))

function isUrlResult(result) {
  return hasScore(result) && hasIssues(result) && Array.isArray(result.pages) &&
    result.pages.every(page => typeof page?.url === 'string' && /^https?:\/\/[^/\s]/.test(page.url) &&
      hasScore(page) && hasIssues(page))
}

function openAudits(db) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const columns = new Set(db.prepare('PRAGMA table_info(audits)').all().map(row => row.name))
    for (const [name, definition] of Object.entries({
      mode: "TEXT NOT NULL DEFAULT 'html'",
      status: "TEXT NOT NULL DEFAULT 'completed'",
      progress: 'INTEGER NOT NULL DEFAULT 100',
      charged: 'INTEGER NOT NULL DEFAULT 1',
      url: 'TEXT',
      max_pages: 'INTEGER NOT NULL DEFAULT 1',
      result: 'TEXT',
      error: 'TEXT'
    })) {
      if (!columns.has(name)) db.exec(`ALTER TABLE audits ADD COLUMN ${name} ${definition}`)
    }
    db.exec('CREATE INDEX IF NOT EXISTS audits_quota ON audits(uid, period, charged); COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }

  const reserve = db.prepare(`
    INSERT INTO audits(project, uid, period, mode, status, progress, url, max_pages)
    SELECT projects.id, users.id, ?, ?, ?, 0, ?, CASE WHEN users.pro THEN ? ELSE ? END
    FROM projects JOIN users ON projects.uid = users.id
    WHERE projects.id = ? AND users.id = ?
      AND (SELECT count(*) FROM audits WHERE uid = users.id AND period = ? AND charged = 1)
        < CASE WHEN users.pro THEN ? ELSE ? END
    RETURNING id AS auditId, project AS projectId, status, url, max_pages AS maxPages
  `)
  const fail = db.prepare(`
    UPDATE audits SET status = 'failed', error = ?, charged = ?, result = NULL
    WHERE id = ? AND status IN ('queued', 'running')
  `)
  const start = db.prepare("UPDATE audits SET status = 'running' WHERE id = ? AND status = 'queued'")
  const progress = db.prepare("UPDATE audits SET progress = max(progress, ?) WHERE id = ? AND status = 'running'")
  const complete = db.prepare(`
    UPDATE audits SET status = 'completed', progress = 100, score = ?, result = ?
    WHERE id = ? AND status = 'running'
  `)
  const capacity = db.prepare("SELECT mode, max_pages FROM audits WHERE id = ? AND status = 'running'")
  const detail = db.prepare(`
    SELECT audits.id AS auditId, project AS projectId, mode, status, progress, url,
      max_pages AS maxPages, score, created, result, error
    FROM audits JOIN projects ON project = projects.id AND projects.uid = audits.uid
    WHERE audits.id = ? AND audits.uid = ?
  `)
  const usage = db.prepare('SELECT count(*) AS total FROM audits WHERE uid = ? AND period = ? AND charged = 1')
  const pending = db.prepare(`
    SELECT id AS auditId, project AS projectId, url, max_pages AS maxPages
    FROM audits WHERE mode = 'simulation' AND status = 'queued' ORDER BY id
  `)

  return {
    reserve(userId, projectId, mode, url) {
      const currentPeriod = period()
      return reserve.get(currentPeriod, mode, mode === 'html' ? 'running' : 'queued', url,
        plans.pro.pages, plans.free.pages, projectId, userId, currentPeriod, plans.pro.audits, plans.free.audits)
    },
    usage: userId => usage.get(userId, period()).total,
    detail(auditId, userId) {
      const row = detail.get(auditId, userId)
      if (!row) return null
      return { ...row, result: row.result ? JSON.parse(row.result) : null }
    },
    fail(auditId, message, refund) {
      fail.run(message, refund ? 0 : 1, auditId)
    },
    updates(auditId) {
      return {
        start: () => start.run(auditId).changes === 1,
        progress(percent) {
          if (!Number.isInteger(percent) || percent < 0 || percent > 99) throw Error('Progression invalide')
          progress.run(percent, auditId)
        },
        complete(result) {
          const current = capacity.get(auditId)
          if (!current) return
          if (current.mode !== 'html') {
            if (!isUrlResult(result)) {
              fail.run('Le format du résultat est invalide.', 1, auditId)
              return
            }
            if (result.pages.length > current.max_pages) {
              fail.run('Le résultat dépasse le plafond de pages.', 1, auditId)
              return
            }
          }
          complete.run(result.score ?? null, JSON.stringify(result), auditId)
        },
        fail: message => fail.run(message || 'Le traitement de l’audit a échoué.', 1, auditId)
      }
    },
    pendingWorker() {
      return db.prepare(`SELECT id AS auditId, project AS projectId, url, max_pages AS maxPages
        FROM audits WHERE mode = 'worker' AND status IN ('queued', 'running')`).all()
    },
    resumeSimulation() {
      db.exec("UPDATE audits SET status = 'queued', progress = 0 WHERE mode = 'simulation' AND status = 'running'")
      return pending.all()
    }
  }
}

module.exports = { openAudits, limitsFor, plans }
