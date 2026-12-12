const { createHash } = require('node:crypto')
const express = require('express')
const Stripe = require('stripe')

function openBilling(db, env, origin, makeStripe = key => new Stripe(key)) {
  const { STRIPE_SECRET_KEY: key, STRIPE_PRICE_ID: price, STRIPE_WEBHOOK_SECRET: secret } = env
  if (key && !key.startsWith('sk_test_')) throw Error('Clé Stripe test uniquement')
  const stripe = key && price && secret ? makeStripe(key) : null
  const landing = new URL('/', origin)

  db.exec('CREATE TABLE IF NOT EXISTS stripe_events (id TEXT PRIMARY KEY NOT NULL)')
  const processed = db.prepare('SELECT id FROM stripe_events WHERE id = ?')
  const record = db.prepare('INSERT OR IGNORE INTO stripe_events(id) VALUES (?)')
  const findCustomer = db.prepare('SELECT id FROM users WHERE customer = ?')
  const findUser = db.prepare('SELECT salt, email, customer FROM users WHERE id = ?')
  const saveCustomer = db.prepare('UPDATE users SET customer = ? WHERE id = ?')
  const savePlan = db.prepare('UPDATE users SET pro = ? WHERE id = ?')
  const operations = new Map()

  async function serialize(userId, action) {
    const pending = (operations.get(userId) ?? Promise.resolve()).catch(() => {}).then(action)
    operations.set(userId, pending)
    try {
      return await pending
    } finally {
      if (operations.get(userId) === pending) operations.delete(userId)
    }
  }

  async function hasPro(customer) {
    for (const status of ['active', 'trialing']) {
      const { data } = await stripe.subscriptions.list({ customer, price, status, limit: 1 })
      if (data.length) return true
    }
    return false
  }

  async function webhook(req, res) {
    if (!stripe) return res.sendStatus(503)
    let event
    try {
      event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), secret)
    } catch {
      return res.sendStatus(400)
    }
    const object = event?.data?.object
    if (event?.livemode !== false || typeof event.id !== 'string' ||
        typeof event.type !== 'string' || !object || typeof object !== 'object') return res.sendStatus(400)
    const subscriptionEvent = event.type.startsWith('customer.subscription.')
    const checkoutEvent = object.mode === 'subscription' &&
      ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)
    if ((!subscriptionEvent && !checkoutEvent) || typeof object.customer !== 'string') return res.sendStatus(200)
    const user = findCustomer.get(object.customer)
    if (!user) return res.sendStatus(200)

    await serialize(user.id, async () => {
      if (processed.get(event.id)) return
      // Relire Stripe même si un événement plus ancien arrive après un événement récent.
      const pro = await hasPro(object.customer)
      db.exec('BEGIN IMMEDIATE')
      try {
        if (record.run(event.id).changes) savePlan.run(Number(pro), user.id)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    })
    res.sendStatus(200)
  }

  async function createSession(req, res) {
    if (!stripe) return res.sendStatus(503)
    const session = await serialize(req.user.id, async () => {
      const user = findUser.get(req.user.id)
      let customer = user.customer
      if (!customer) {
        const key = createHash('sha256').update(user.salt).digest('hex')
        const created = await stripe.customers.create({ email: user.email }, { idempotencyKey: 'customer-' + key })
        customer = created.id
        saveCustomer.run(customer, req.user.id)
      }
      if (req.path === '/api/portal' || await hasPro(customer)) {
        return stripe.billingPortal.sessions.create({ customer, return_url: landing.href })
      }
      const open = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })
      const existing = open.data.find(session => session.metadata?.a11yscan_price === price && session.url)
      if (existing) return existing
      return stripe.checkout.sessions.create({
        customer, mode: 'subscription', line_items: [{ price, quantity: 1 }],
        metadata: { a11yscan_price: price },
        success_url: new URL('?success', landing).href,
        cancel_url: new URL('?cancel', landing).href
      })
    })
    res.json({ url: session.url })
  }

  return {
    enabled: Boolean(stripe),
    webhook: [express.raw({ type: 'application/json' }), webhook],
    createSession
  }
}

module.exports = openBilling
