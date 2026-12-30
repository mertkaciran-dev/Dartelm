'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { attachMediaRecords } from '@/lib/media-server'
import { createCheckout } from '@/lib/payments'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FILE_PATH_PATTERN = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(zip|pdf)$/i
const PRODUCT_CATEGORIES = ['theme', 'script', 'ui_kit', 'tool_pack']
const PRODUCT_TYPES = ['template', 'source_code', 'full_project', 'service_package']
const LICENSES = ['standard', 'extended', 'open']
const CURRENCIES = ['TRY', 'USD', 'EUR']
const MAX_DELIVERY_BYTES = 100 * 1024 * 1024

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) console.error('Marketplace action auth check failed:', error)
  if (!user) redirect('/login')
  return user
}

function validHttpsUrl(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      url.hostname.length > 0 &&
      !url.username &&
      !url.password &&
      value.length <= 2048
  } catch {
    return false
  }
}

function parseDeliveryFiles(raw, userId, productId) {
  if (typeof raw !== 'string' || raw.length > 30000) return null
  let items
  try {
    items = JSON.parse(raw)
  } catch {
    return null
  }
  if (!Array.isArray(items) || items.length > 5) return null

  const paths = new Set()
  const rows = []
  for (const [position, item] of items.entries()) {
    if (
      !item ||
      typeof item.path !== 'string' ||
      typeof item.file_name !== 'string' ||
      typeof item.mime_type !== 'string' ||
      !Number.isInteger(item.size_bytes) ||
      item.size_bytes < 1 ||
      item.size_bytes > MAX_DELIVERY_BYTES ||
      item.position !== position
    ) return null

    const match = item.path.match(FILE_PATH_PATTERN)
    if (
      !match ||
      match[1].toLowerCase() !== userId.toLowerCase() ||
      match[2].toLowerCase() !== productId.toLowerCase() ||
      paths.has(item.path)
    ) return null

    const extension = match[4].toLowerCase()
    const expectedMime = extension === 'zip' ? 'application/zip' : 'application/pdf'
    const fileName = item.file_name.split(/[\\/]/).pop().trim()
    if (
      item.mime_type !== expectedMime ||
      !fileName ||
      fileName.length > 200 ||
      /[\u0000-\u001f\u007f]/.test(fileName)
    ) return null

    paths.add(item.path)
    rows.push({
      product_id: productId,
      storage_path: item.path,
      file_name: fileName,
      mime_type: expectedMime,
      size_bytes: item.size_bytes,
      position,
    })
  }
  return rows
}

export async function createProduct(prev, formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  const title = String(formData.get('title') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || '')
  const productType = String(formData.get('product_type') || '')
  const license = String(formData.get('license') || '')
  const currency = String(formData.get('currency') || '')
  const priceRaw = String(formData.get('price') || '').trim().replace(',', '.')
  const price = /^\d{1,7}(?:\.\d{1,2})?$/.test(priceRaw) ? Number(priceRaw) : Number.NaN
  const demoUrl = String(formData.get('demo_url') || '').trim()
  const versionNotes = String(formData.get('version_notes') || '').trim()
  const rawTags = String(formData.get('technology_tags') || '')
  const tags = rawTags.split(',').map((tag) => tag.trim()).filter(Boolean)
  const projectId = String(formData.get('project_id') || '').trim()

  const setError = (code) => redirect(`/market/new?error=${code}`)
  if (title.length < 3 || title.length > 120) setError('title')
  if (description.length < 20 || description.length > 8000) setError('description')
  if (!Number.isFinite(price) || price < 0 || price * 100 > 2147483647) setError('price')
  if (!PRODUCT_CATEGORIES.includes(category)) setError('category')
  if (!PRODUCT_TYPES.includes(productType)) setError('type')
  if (!LICENSES.includes(license)) setError('license')
  if (!validHttpsUrl(demoUrl)) setError('demo')
  if (
    tags.length > 15 ||
    tags.some((tag) => tag.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} .+#-]*$/u.test(tag))
  ) setError('tags')
  if (!CURRENCIES.includes(currency)) setError('failed')
  if (versionNotes.length > 5000) setError('failed')

  let linkedProjectId = null
  if (projectId) {
    if (!UUID_PATTERN.test(projectId)) setError('project')
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('owner_id', user.id)
      .maybeSingle()
    if (projectError) console.error('Linked project ownership check failed:', projectError)
    if (!project) setError('project')
    linkedProjectId = project.id
  }

  const { data, error } = await supabase
    .from('products')
    .insert({
      project_id: linkedProjectId,
      seller_id: user.id,
      title,
      description,
      category,
      price_cents: Math.round(price * 100),
      currency,
      license,
      product_type: productType,
      demo_url: demoUrl || null,
      technology_tags: tags,
      version_notes: versionNotes,
      status: 'draft',
    })
    .select('id')
    .single()
  if (error || !data) {
    if (error) console.error('Product draft creation failed:', error)
    setError('failed')
  }

  const mediaError = await attachMediaRecords(supabase, formData, 'product', data.id, user.id)
  if (mediaError) {
    const { error: deleteError } = await supabase.from('products').delete().eq('id', data.id)
    if (deleteError) console.error('Could not roll back product draft after gallery failure:', deleteError)
    if (mediaError !== 'invalid') console.error('Product gallery attachment failed.')
    setError('failed')
  }

  revalidatePath('/market')
  redirect(`/market/${data.id}?taslak=1`)
}

export async function publishProduct(productId, formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof productId !== 'string' || !UUID_PATTERN.test(productId)) return { error: 'invalid_product' }

  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id,product_type,status')
    .eq('id', productId)
    .eq('seller_id', user.id)
    .maybeSingle()
  if (productError || !product) {
    if (productError) console.error('Draft product lookup failed:', productError)
    return { error: 'product_not_found' }
  }
  if (product.status !== 'draft') return { error: 'invalid_product_state' }

  const rows = parseDeliveryFiles(formData.get('delivery_files'), user.id, productId)
  if (!rows || (product.product_type !== 'service_package' && rows.length === 0)) {
    return { error: 'invalid_delivery_files' }
  }

  if (rows.length) {
    const directory = `${user.id}/${productId}`
    const { data: storedFiles, error: storageError } = await supabase
      .storage
      .from('product-deliverables')
      .list(directory, { limit: 100 })
    if (storageError) {
      console.error('Could not verify uploaded product files:', storageError)
      return { error: 'delivery_file_missing' }
    }
    const storedPaths = new Set((storedFiles || []).map((file) => `${directory}/${file.name}`))
    if (rows.some((row) => !storedPaths.has(row.storage_path))) {
      return { error: 'delivery_file_missing' }
    }
    const { error: insertError } = await supabase.from('product_deliverables').insert(rows)
    if (insertError) {
      console.error('Product delivery metadata insert failed:', insertError)
      return { error: 'delivery_metadata_failed' }
    }
  }

  const { data: published, error } = await supabase.rpc('publish_product', {
    p_product_id: productId,
  })
  if (error || !published) {
    if (error) console.error('Product publish RPC failed:', error)
    if (rows.length) {
      const { error: cleanupError } = await supabase
        .from('product_deliverables')
        .delete()
        .eq('product_id', productId)
      if (cleanupError) console.error('Could not roll back product delivery metadata:', cleanupError)
    }
    return { error: 'publish_failed' }
  }
  revalidatePath('/market')
  revalidatePath(`/market/${productId}`)
  revalidatePath('/market/seller')
  return { ok: true }
}

export async function setProductStatus(productId, status) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof productId !== 'string' ||
    !UUID_PATTERN.test(productId) ||
    !['published', 'paused', 'archived'].includes(status)
  ) return { error: 'invalid_request' }

  const { data, error } = await supabase.rpc('set_product_status', {
    p_product_id: productId,
    p_status: status,
  })
  if (error || !data) {
    if (error) console.error('Product status update failed:', error)
    return { error: 'status_failed' }
  }
  revalidatePath('/market')
  revalidatePath('/market/seller')
  revalidatePath(`/market/${productId}`)
  return { ok: true }
}

export async function startProductCheckout(productId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof productId !== 'string' || !UUID_PATTERN.test(productId)) redirect('/market')

  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id,seller_id,title,price_cents,currency,status')
    .eq('id', productId)
    .eq('status', 'published')
    .maybeSingle()
  if (productError || !product || product.seller_id === user.id) {
    if (productError) console.error('Checkout product lookup failed:', productError)
    redirect(`/market/${productId}?checkout=error`)
  }

  if (product.price_cents === 0) {
    const { error } = await supabase.rpc('claim_free_product', { p_product_id: productId })
    if (error) {
      console.error('Free product claim failed:', error)
      redirect(`/market/${productId}?checkout=error`)
    }
    revalidatePath('/orders')
    redirect(`/market/${productId}?checkout=free`)
  }

  let checkout
  try {
    checkout = await createCheckout({
      productId: product.id,
      productTitle: product.title,
      amountCents: product.price_cents,
      currency: product.currency,
      buyerId: user.id,
    })
  } catch (checkoutError) {
    console.error('Product checkout could not be created:', checkoutError)
    redirect(`/market/${productId}?checkout=error`)
  }
  if (checkout.status === 'disabled') redirect(`/market/${productId}?checkout=disabled`)
  if (checkout.status !== 'ready' || typeof checkout.url !== 'string') {
    redirect(`/market/${productId}?checkout=error`)
  }
  let checkoutUrl
  try {
    checkoutUrl = new URL(checkout.url)
  } catch {
    redirect(`/market/${productId}?checkout=error`)
  }
  if (checkoutUrl.protocol !== 'https:') redirect(`/market/${productId}?checkout=error`)
  redirect(checkoutUrl.toString())
}

export async function toggleProductWishlist(productId, shouldSave) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof productId !== 'string' || !UUID_PATTERN.test(productId) || typeof shouldSave !== 'boolean') {
    return { error: 'invalid_request' }
  }
  if (shouldSave) {
    const { error } = await supabase.from('product_wishlists').insert({
      user_id: user.id,
      product_id: productId,
    })
    if (error && error.code !== '23505') {
      console.error('Adding product to wishlist failed:', error)
      return { error: 'wishlist_failed' }
    }
  } else {
    const { error } = await supabase
      .from('product_wishlists')
      .delete()
      .eq('user_id', user.id)
      .eq('product_id', productId)
    if (error) {
      console.error('Removing product from wishlist failed:', error)
      return { error: 'wishlist_failed' }
    }
  }
  revalidatePath('/market/wishlist')
  revalidatePath(`/market/${productId}`)
  return { ok: true }
}

export async function submitProductReview(productId, values) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof productId !== 'string' || !UUID_PATTERN.test(productId)) return { error: 'invalid_request' }
  const rating = Number(values?.rating)
  const title = String(values?.title || '').trim()
  const body = String(values?.body || '').trim()
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || title.length > 100 || body.length < 3 || body.length > 3000) {
    return { error: 'invalid_review' }
  }

  const { data: orders, error: orderError } = await supabase
    .from('orders')
    .select('id,status,payment_verified,amount_cents')
    .eq('product_id', productId)
    .eq('buyer_id', user.id)
  if (orderError) {
    console.error('Review eligibility lookup failed:', orderError)
    return { error: 'review_failed' }
  }
  const order = (orders || []).find((item) =>
    (item.status === 'paid' && item.payment_verified) ||
    (item.status === 'fulfilled' && item.amount_cents === 0)
  )
  if (!order) return { error: 'review_not_eligible' }

  const { error } = await supabase.from('product_reviews').insert({
    product_id: productId,
    order_id: order.id,
    buyer_id: user.id,
    rating,
    title,
    body,
  })
  if (error) {
    if (error.code === '23505') return { error: 'review_exists' }
    console.error('Product review insert failed:', error)
    return { error: 'review_failed' }
  }
  revalidatePath(`/market/${productId}`)
  return { ok: true }
}

export async function respondToProductReview(reviewId, productId, response) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof reviewId !== 'string' ||
    !UUID_PATTERN.test(reviewId) ||
    typeof productId !== 'string' ||
    !UUID_PATTERN.test(productId) ||
    typeof response !== 'string' ||
    response.trim().length < 3 ||
    response.trim().length > 3000
  ) return { error: 'invalid_response' }

  const { data, error } = await supabase.rpc('set_product_review_response', {
    p_review_id: reviewId,
    p_response: response.trim(),
  })
  if (error || !data) {
    if (error) console.error('Product review response failed:', error)
    return { error: 'review_response_failed' }
  }
  revalidatePath(`/market/${productId}`)
  return { ok: true }
}

export async function requestProductRefund(orderId, reason) {
  const supabase = createClient()
  await getUser(supabase)
  if (typeof orderId !== 'string' || !UUID_PATTERN.test(orderId) || typeof reason !== 'string') {
    return { error: 'invalid_request' }
  }
  const cleanReason = reason.trim()
  if (cleanReason.length < 10 || cleanReason.length > 2000) return { error: 'invalid_reason' }

  const { error } = await supabase.rpc('request_product_refund', {
    p_order_id: orderId,
    p_reason: cleanReason,
  })
  if (error) {
    if (error.code === '23505') return { error: 'refund_exists' }
    console.error('Refund request insert failed:', error)
    return { error: 'refund_failed' }
  }
  revalidatePath('/orders')
  revalidatePath('/market/seller')
  return { ok: true }
}

export async function decideProductRefund(requestId, decision, response) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof requestId !== 'string' ||
    !UUID_PATTERN.test(requestId) ||
    !['accepted', 'declined'].includes(decision) ||
    typeof response !== 'string' ||
    response.trim().length > 2000
  ) return { error: 'invalid_request' }
  const { data, error } = await supabase.rpc('decide_product_refund', {
    p_request_id: requestId,
    p_decision: decision,
    p_response: response.trim(),
  })
  if (error || !data) {
    if (error) console.error('Refund decision failed:', error)
    return { error: 'refund_decision_failed' }
  }
  revalidatePath('/market/seller')
  revalidatePath('/orders')
  return { ok: true }
}
