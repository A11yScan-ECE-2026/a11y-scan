const delay = require('node:timers/promises').setTimeout

module.exports = {
  mode: 'simulation',
  enqueue(job, updates) {
    setImmediate(async () => {
      try {
        await delay(350)
        if (!updates.start()) return
        updates.progress(40)
        await delay(900)
        const issues = [{
          wcag: '1.1.1',
          fix: 'Ajouter une alternative adaptée à l’image.',
          weight: 10,
          css: 'main > img',
          html: '<img src="exemple.png">'
        }]
        const page = { url: job.url, score: 90, errors: issues }
        updates.complete({ score: 90, errors: issues, pages: [page] })
      } catch {
        updates.fail()
      }
    })
  }
}
