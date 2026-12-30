// The database raises 'rate_limited' (migration 015) when a user writes too fast.
export function isRateLimited(error) {
  if (!error) return false
  const text = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`
  return text.includes('rate_limited')
}
