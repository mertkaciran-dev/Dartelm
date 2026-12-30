const MEDIA_PUBLIC_URL_MARKER = '/storage/v1/object/public/media/'

export async function fetchMediaByEntity(supabase, entityType, entityIds) {
  if (!entityIds?.length) return {}
  const { data, error } = await supabase
    .from('media')
    .select('id,entity_id,url,position,alt')
    .eq('entity_type', entityType)
    .in('entity_id', entityIds)
    .order('position', { ascending: true })
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.error('The media table is not available; apply supabase/007_media_galeri.sql before enabling galleries.')
      return {}
    }
    console.error(`Could not load ${entityType} media:`, error)
    throw new Error(`Could not load ${entityType} media`)
  }

  const signedItems = await Promise.all((data || []).map(async (item) => {
    const markerIndex = item.url.indexOf(MEDIA_PUBLIC_URL_MARKER)
    if (markerIndex === -1) return item
    let path
    try {
      path = decodeURIComponent(item.url.slice(markerIndex + MEDIA_PUBLIC_URL_MARKER.length).split('?')[0])
    } catch (decodeError) {
      console.error('Could not decode stored media object path:', decodeError)
      return null
    }
    const { data: signedData, error: signedUrlError } = await supabase
      .storage
      .from('media')
      .createSignedUrl(path, 3600)
    if (signedUrlError) {
      console.error('Could not sign stored media URL:', signedUrlError)
      return null
    }
    return { ...item, url: signedData?.signedUrl || null }
  }))

  return signedItems.filter((item) => item?.url).reduce((grouped, item) => {
    if (!grouped[item.entity_id]) grouped[item.entity_id] = []
    grouped[item.entity_id].push(item)
    return grouped
  }, {})
}
