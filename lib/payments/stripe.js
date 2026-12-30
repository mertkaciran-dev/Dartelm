import { createHmac, timingSafeEqual } from 'node:crypto'

const SIGNATURE_TOLERANCE_SECONDS = 300

function verifyStripeSignature(payload, signatureHeader, secret) {
  if (!secret || !signatureHeader) return false
  const parts = signatureHeader.split(',').map((part) => part.trim())
  const timestampPart = parts.find((part) => part.startsWith('t='))
  const signatures = parts
    .filter((part) => part.startsWith('v1='))
    .map((part) => part.slice(3))
  const timestamp = Number(timestampPart?.slice(2))
  const nowSeconds = Math.floor(Date.now() / 1000)
  if (
    !Number.isInteger(timestamp) ||
    Math.abs(nowSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS ||
    !signatures.length
  ) return false

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${payload}`, 'utf8')
    .digest()
  return signatures.some((signature) => {
    if (!/^[0-9a-f]{64}$/i.test(signature)) return false
    const received = Buffer.from(signature, 'hex')
    return received.length === expected.length && timingSafeEqual(received, expected)
  })
}

export async function createCheckout() {
  return { status: 'disabled' }
}

export async function handleWebhook(request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) {
    const error = new Error('Stripe webhook secret is not configured')
    error.code = 'provider_not_configured'
    throw error
  }
  const payload = await request.text()
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), secret)) {
    const error = new Error('Invalid Stripe webhook signature')
    error.code = 'invalid_signature'
    throw error
  }

  let event
  try {
    event = JSON.parse(payload)
  } catch {
    const error = new Error('Invalid Stripe webhook payload')
    error.code = 'invalid_payload'
    throw error
  }
  return { received: true, applied: false, eventType: String(event.type || '').slice(0, 100) }
}
