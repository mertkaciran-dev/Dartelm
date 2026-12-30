'use client'

const MAX_FILES = 10
const MAX_BYTES = 5 * 1024 * 1024

export async function uploadMediaFiles(images, supabase, ownerId) {
  if (!Array.isArray(images) || images.length > MAX_FILES) throw new Error('Invalid image selection')
  if (!images.length) return []

  if (!ownerId) {
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Authentication required')
    ownerId = user.id
  }
  const results = await Promise.allSettled(images.map(async (image, position) => {
    if (image.blob?.type !== 'image/webp' || image.blob.size > MAX_BYTES) {
      throw new Error('Invalid processed image')
    }
    const path = `${ownerId}/${crypto.randomUUID()}.webp`
    const { error } = await supabase.storage.from('media').upload(path, image.blob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    })
    if (error) throw error
    return { path, position, alt: image.alt.trim() }
  }))

  const uploaded = results.filter((result) => result.status === 'fulfilled').map((result) => result.value)
  const failed = results.find((result) => result.status === 'rejected')
  if (failed) {
    await removeMediaUploads(supabase, uploaded)
    console.error('Media upload failed:', failed.reason)
    throw new Error('Media upload failed')
  }
  return uploaded
}

export async function removeMediaUploads(supabase, items) {
  const paths = (items || []).map((item) => item.path).filter(Boolean)
  if (!paths.length) return
  const { error } = await supabase.storage.from('media').remove(paths)
  if (error) console.error('Could not remove temporary media uploads:', error)
}
