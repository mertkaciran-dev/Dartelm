'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { publishProduct } from '@/app/actions5'
import { useLang } from './LanguageProvider'

const MAX_FILE_BYTES = 100 * 1024 * 1024
const MAX_FILES = 5

function getAllowedFile(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (extension === 'zip' && ['', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream'].includes(file.type)) {
    return { extension, mimeType: 'application/zip' }
  }
  if (extension === 'pdf' && ['', 'application/pdf', 'application/octet-stream'].includes(file.type)) {
    return { extension, mimeType: 'application/pdf' }
  }
  return null
}

export default function ProductDeliveryManager({ productId, productType }) {
  const { t: dict } = useLang()
  const t = dict.market.delivery
  const router = useRouter()
  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function uploadFiles(event) {
    const selected = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    if (!selected.length) return
    setError('')
    setInfo('')
    if (files.length + selected.length > MAX_FILES) {
      setError(t.tooMany)
      return
    }
    const checked = selected.map((file) => ({ file, allowed: getAllowedFile(file) }))
    if (checked.some(({ allowed }) => !allowed)) {
      setError(t.invalidType)
      return
    }
    if (selected.some((file) => file.size < 1 || file.size > MAX_FILE_BYTES)) {
      setError(t.tooLarge)
      return
    }

    setUploading(true)
    const supabase = createClient()
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      if (!user) {
        setError(t.uploadFailed)
        return
      }

      const added = []
      for (const { file, allowed } of checked) {
        const path = `${user.id}/${productId}/${crypto.randomUUID()}.${allowed.extension}`
        const { error: uploadError } = await supabase
          .storage
          .from('product-deliverables')
          .upload(path, file, { contentType: allowed.mimeType, upsert: false })
        if (uploadError) {
          console.error('Product delivery upload failed:', uploadError)
          if (added.length) {
            const { error: cleanupError } = await supabase
              .storage
              .from('product-deliverables')
              .remove(added.map((item) => item.path))
            if (cleanupError) console.error('Could not clean up incomplete product delivery upload:', cleanupError)
          }
          setError(t.uploadFailed)
          return
        }
        added.push({
          path,
          file_name: file.name.trim().slice(0, 200),
          mime_type: allowed.mimeType,
          size_bytes: file.size,
        })
      }
      setFiles((current) => [...current, ...added])
      setInfo(t.uploaded)
    } catch (uploadError) {
      console.error('Could not prepare product delivery upload:', uploadError)
      setError(t.uploadFailed)
    } finally {
      setUploading(false)
    }
  }

  async function removeFile(path) {
    setError('')
    setInfo('')
    try {
      const { error: removeError } = await createClient()
        .storage
        .from('product-deliverables')
        .remove([path])
      if (removeError) throw removeError
      setFiles((current) => current.filter((file) => file.path !== path))
      setInfo(t.removed)
    } catch (removeError) {
      console.error('Could not remove product delivery file:', removeError)
      setError(t.removeFailed)
    }
  }

  async function handlePublish(event) {
    event.preventDefault()
    setError('')
    setInfo('')
    setPublishing(true)
    try {
      const formData = new FormData(event.currentTarget)
      formData.set('delivery_files', JSON.stringify(files.map((file, position) => ({ ...file, position }))))
      const result = await publishProduct(productId, formData)
      if (result?.error) {
        setError(t.publishFailed)
        return
      }
      router.replace(`/market/${productId}?yayinda=1`)
      router.refresh()
    } catch (publishError) {
      console.error('Could not publish product:', publishError)
      setError(t.publishFailed)
    } finally {
      setPublishing(false)
    }
  }

  return (
    <form onSubmit={handlePublish} className="card space-y-4 rounded-2xl p-5">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{t.title}</h2>
        <p className="mt-1 text-sm text-steel">
          {productType === 'service_package' ? t.serviceInstructions : t.instructions}
        </p>
      </div>
      <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-line px-5 text-sm font-bold text-ink hover:bg-paper">
        <span>{uploading ? t.uploading : t.choose}</span>
        <input
          type="file"
          accept=".zip,.pdf,application/zip,application/pdf"
          multiple
          disabled={uploading || publishing || files.length >= MAX_FILES}
          onChange={uploadFiles}
          className="sr-only"
        />
      </label>
      {files.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {files.map((file) => (
            <li key={file.path} className="flex min-w-0 flex-wrap items-center gap-2 p-3">
              <span className="min-w-0 flex-1 break-all text-sm font-medium text-ink">{file.file_name}</span>
              <span className="shrink-0 text-xs text-steel">{t.uploaded}</span>
              <button
                type="button"
                disabled={uploading || publishing}
                onClick={() => removeFile(file.path)}
                aria-label={`${t.remove}: ${file.file_name}`}
                className="min-h-11 rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {t.remove}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-paper p-4 text-sm text-steel">{t.empty}</p>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
      {info && <p role="status" aria-live="polite" className="text-sm font-medium text-emerald-700">{info}</p>}
      <button disabled={uploading || publishing} className="btn min-h-11 w-full rounded-full disabled:opacity-60">
        {publishing ? t.publishing : t.publish}
      </button>
    </form>
  )
}
