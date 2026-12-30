import * as testProvider from './test'
import * as stripeProvider from './stripe'
import * as iyzicoProvider from './iyzico'

const providers = {
  test: testProvider,
  stripe: stripeProvider,
  iyzico: iyzicoProvider,
}

function getProvider() {
  const providerName = process.env.PAYMENT_PROVIDER || 'test'
  const provider = providers[providerName]
  if (!provider) {
    const error = new Error('Unsupported payment provider')
    error.code = 'provider_not_supported'
    throw error
  }
  return provider
}

export async function createCheckout(checkoutData) {
  return getProvider().createCheckout(checkoutData)
}

export async function handleWebhook(request) {
  return getProvider().handleWebhook(request)
}
