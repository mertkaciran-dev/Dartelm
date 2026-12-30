'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { useLang } from './LanguageProvider'
import { UploadIcon } from './Icons'

const MAX_FILES = 10
const MAX_BYTES = 5 * 1024 * 1024
const MAX_EDGE = 1600
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function resizeImage(file) {
  return createImageBitmap(file).then((bitmap) => {
    const ratio = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      throw new Error('Canvas is unavailable')
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob || blob.type !== 'image/webp' || blob.size > MAX_BYTES) {
          reject(new Error('WebP conversion failed'))
          return
        }
        resolve(blob)
      }, 'image/webp', 0.82)
    })
  })
}

export default function MediaUploader({ images, onChange, onBusyChange = () => {}, disabled = false }) {
  const { t: dict } = useLang()
  const t = dict.media
  const inputId = useId()
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const urlsRef = useRef(new Set())
  const draggedIdRef = useRef(null)

  useEffect(() => () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  async function addFiles(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    if (images.length + files.length > MAX_FILES) {
      setError(t.tooMany)
      return
    }
    setError('')
    setProcessing(true)
    onBusyChange(true)
    const added = []
    try {
      for (const file of files) {
        if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('unsupported')
        if (file.size > MAX_BYTES) throw new Error('tooLarge')
        const blob = await resizeImage(file)
        const preview = URL.createObjectURL(blob)
        urlsRef.current.add(preview)
        added.push({
          id: crypto.randomUUID(),
          blob,
          preview,
          alt: '',
        })
      }
      onChange([...images, ...added])
    } catch (cause) {
      added.forEach((image) => {
        URL.revokeObjectURL(image.preview)
        urlsRef.current.delete(image.preview)
      })
      setError(cause.message === 'unsupported' ? t.unsupported : cause.message === 'tooLarge' ? t.tooLarge : t.processError)
    } finally {
      setProcessing(false)
      onBusyChange(false)
    }
  }

  function removeImage(id) {
    const image = images.find((item) => item.id === id)
    if (image) {
      URL.revokeObjectURL(image.preview)
      urlsRef.current.delete(image.preview)
      onChange(images.filter((item) => item.id !== id))
    }
  }

  function moveImage(fromIndex, toIndex) {
    if (toIndex < 0 || toIndex >= images.length) return
    const next = [...images]
    const [image] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, image)
    onChange(next)
  }

  return (
    <section aria-label={t.title} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">{t.title}</h2>
        <p className="text-xs text-steel">{images.length}/10</p>
      </div>
      <p className="text-xs text-steel">{t.description}</p>
      <label
        htmlFor={inputId}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          addFiles(event.dataTransfer.files)
        }}
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-paper/60 px-4 py-5 text-center transition-colors hover:border-ink/40 hover:bg-paper ${disabled || processing || images.length >= MAX_FILES ? 'pointer-events-none opacity-60' : ''}`}
      >
        <UploadIcon className="h-6 w-6 text-steel" />
        <span className="mt-1 text-sm font-semibold text-ink">
          {images.length ? t.addMore : t.choose}
        </span>
        <input
          id={inputId}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          multiple
          disabled={disabled || processing || images.length >= MAX_FILES}
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </label>

      {processing && <p role="status" className="text-sm text-steel">{t.processing}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {images.length > 0 && (
        <ol className="grid gap-3 sm:grid-cols-2">
          {images.map((image, index) => (
            <li
              key={image.id}
              draggable={!disabled}
              onDragStart={() => { draggedIdRef.current = image.id }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                const from = images.findIndex((item) => item.id === draggedIdRef.current)
                moveImage(from, index)
                draggedIdRef.current = null
              }}
              className="min-w-0 rounded-xl border border-line bg-white p-2.5"
            >
              <img src={image.preview} alt={image.alt || t.emptyAlt.replace('{number}', String(index + 1))} className="aspect-[16/10] w-full rounded-lg bg-paper object-contain" />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-medium text-steel">{t.drag} · {index + 1}</span>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" disabled={disabled || index === 0} onClick={() => moveImage(index, index - 1)} aria-label={t.moveUp} className="btn-ghost h-11 w-11 px-0 py-0">↑</button>
                  <button type="button" disabled={disabled || index === images.length - 1} onClick={() => moveImage(index, index + 1)} aria-label={t.moveDown} className="btn-ghost h-11 w-11 px-0 py-0">↓</button>
                  <button type="button" disabled={disabled} onClick={() => removeImage(image.id)} aria-label={t.remove} className="btn-ghost h-11 w-11 px-0 py-0 text-red-700">×</button>
                </div>
              </div>
              <label className="mt-2 block text-xs font-semibold text-ink">
                {t.alt}
                <input
                  value={image.alt}
                  maxLength={300}
                  disabled={disabled}
                  onChange={(event) => onChange(images.map((item) => item.id === image.id ? { ...item, alt: event.target.value } : item))}
                  placeholder={t.altPlaceholder}
                  className="input mt-1 py-2 text-xs"
                />
              </label>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
