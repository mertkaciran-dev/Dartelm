export async function createCheckout() {
  return { status: 'disabled' }
}

export async function handleWebhook() {
  const error = new Error('Webhooks are disabled in test mode')
  error.code = 'payments_disabled'
  throw error
}
