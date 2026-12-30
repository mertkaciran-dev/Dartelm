import { handleWebhook } from '@/lib/payments'

export const runtime = 'nodejs'

export async function POST(request) {
  try {
    const result = await handleWebhook(request)
    return Response.json(
      { received: result.received, applied: false },
      { status: 202 },
    )
  } catch (error) {
    if (error?.code === 'invalid_signature') {
      return Response.json({ error: 'invalid_signature' }, { status: 401 })
    }
    if (error?.code === 'invalid_payload') {
      return Response.json({ error: 'invalid_payload' }, { status: 400 })
    }
    if (error?.code === 'payments_disabled') {
      return Response.json({ error: 'payments_disabled' }, { status: 503 })
    }
    console.error('Payment webhook was rejected:', error)
    return Response.json({ error: 'provider_not_configured' }, { status: 503 })
  }
}
