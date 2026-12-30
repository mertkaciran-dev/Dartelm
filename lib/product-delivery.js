export async function fetchSignedProductDeliverables(supabase, productId) {
  const { data: files, error } = await supabase
    .from('product_deliverables')
    .select('id,storage_path,file_name,mime_type,size_bytes,position')
    .eq('product_id', productId)
    .order('position', { ascending: true })
  if (error) {
    console.error('Could not load authorized product delivery files:', error)
    throw new Error('Could not load product delivery files')
  }

  return Promise.all((files || []).map(async (file) => {
    const { data, error: signingError } = await supabase
      .storage
      .from('product-deliverables')
      .createSignedUrl(file.storage_path, 300)
    if (signingError || !data?.signedUrl) {
      if (signingError) console.error('Could not sign an authorized product delivery file:', signingError)
      throw new Error('Could not sign product delivery file')
    }
    return { ...file, url: data.signedUrl }
  }))
}
