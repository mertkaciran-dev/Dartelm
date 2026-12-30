const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function attachMediaRecords(supabase, formData, entityType, entityId, ownerId) {
  const raw = formData.get('media_payload')
  if (raw === null || raw === '') return null
  if (typeof raw !== 'string' || raw.length > 30000) return 'invalid'

  let items
  try {
    items = JSON.parse(raw)
  } catch {
    return 'invalid'
  }
  if (!Array.isArray(items) || items.length > 10) return 'invalid'

  const positions = new Set()
  const rows = []
  for (const [index, item] of items.entries()) {
    if (
      !item ||
      typeof item.path !== 'string' ||
      typeof item.alt !== 'string' ||
      item.alt.length > 300 ||
      !Number.isInteger(item.position) ||
      item.position < 0 ||
      item.position > 9 ||
      positions.has(item.position)
    ) return 'invalid'

    const match = item.path.match(/^([0-9a-f-]{36})\/([0-9a-f-]{36})\.webp$/i)
    if (
      !match ||
      match[1].toLowerCase() !== ownerId.toLowerCase() ||
      !UUID_PATTERN.test(match[1]) ||
      !UUID_PATTERN.test(match[2]) ||
      item.position !== index
    ) return 'invalid'
    positions.add(item.position)
    const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(item.path)
    rows.push({
      owner_id: ownerId,
      entity_type: entityType,
      entity_id: entityId,
      url: publicUrl,
      position: item.position,
      alt: item.alt.trim(),
    })
  }

  if (!rows.length) return null
  const { error } = await supabase.from('media').insert(rows)
  return error ? 'insert_failed' : null
}
