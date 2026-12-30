export async function createCheckout() {
  return { status: 'disabled' }
}

export async function handleWebhook() {
  const error = new Error('The iyzico adapter is not configured')
  error.code = 'provider_not_configured'
  throw error
}
