'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { setProfileImage } from '@/app/actions-profile-media'
import { useLang } from './LanguageProvider'
import { CameraIcon } from './Icons'
import { PROFILE_IMAGE_SPECS, profileImageUrl } from '@/lib/profile-media'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const MAX_INPUT_BYTES = 15 * 1024 * 1024
const MAX_OUTPUT_BYTES = 2.9 * 1024 * 1024
const MAX_ZOOM = 3

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

async function encode(canvas) {
  for (const quality of [0.88, 0.78, 0.68]) {
    const webp = await toBlob(canvas, 'image/webp', quality)
    if (webp?.type === 'image/webp') {
      if (webp.size <= MAX_OUTPUT_BYTES) return { blob: webp, ext: 'webp', type: 'image/webp' }
      continue
    }
    // Browsers without WebP encoding (older Safari) fall back to JPEG.
    const jpeg = await toBlob(canvas, 'image/jpeg', quality)
    if (jpeg && jpeg.size <= MAX_OUTPUT_BYTES) return { blob: jpeg, ext: 'jpg', type: 'image/jpeg' }
  }
  throw new Error('Image too large after compression')
}

function frameSize(kind) {
  const vw = typeof window === 'undefined' ? 400 : window.innerWidth
  const max = kind === 'banner' ? 720 : 360
  const width = Math.max(240, Math.min(max, vw - 48))
  return { width, height: Math.round(width / PROFILE_IMAGE_SPECS[kind].aspect) }
}

function CropModal({ kind, bitmap, src, labels, busy, error, onCancel, onSave }) {
  const [frame] = useState(() => frameSize(kind))
  const baseScale = Math.max(frame.width / bitmap.width, frame.height / bitmap.height)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState(() => ({
    x: (frame.width - bitmap.width * baseScale) / 2,
    y: (frame.height - bitmap.height * baseScale) / 2,
  }))
  const drag = useRef(null)
  const dialogRef = useRef(null)

  const clamp = useCallback((pos, z) => {
    const w = bitmap.width * baseScale * z
    const h = bitmap.height * baseScale * z
    return {
      x: Math.min(0, Math.max(frame.width - w, pos.x)),
      y: Math.min(0, Math.max(frame.height - h, pos.y)),
    }
  }, [bitmap, baseScale, frame])

  useEffect(() => {
    dialogRef.current?.focus()
    const onKey = (event) => { if (event.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [busy, onCancel])

  function changeZoom(next) {
    const z = Math.min(MAX_ZOOM, Math.max(1, next))
    // Keep the centre of the frame fixed while zooming.
    const cx = frame.width / 2
    const cy = frame.height / 2
    const ratio = z / zoom
    setOffset((pos) => clamp({ x: cx - (cx - pos.x) * ratio, y: cy - (cy - pos.y) * ratio }, z))
    setZoom(z)
  }

  function onPointerDown(event) {
    if (busy) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: offset }
  }
  function onPointerMove(event) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    setOffset(clamp({ x: d.start.x + event.clientX - d.x, y: d.start.y + event.clientY - d.y }, zoom))
  }
  function onPointerUp(event) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }
  function onWheel(event) {
    if (busy) return
    changeZoom(zoom - event.deltaY * 0.0015)
  }
  function onKeyDown(event) {
    const step = event.shiftKey ? 40 : 12
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (moves[event.key]) {
      event.preventDefault()
      const [dx, dy] = moves[event.key]
      setOffset((pos) => clamp({ x: pos.x + dx, y: pos.y + dy }, zoom))
    }
  }

  function save() {
    const scale = baseScale * zoom
    onSave({
      sx: -offset.x / scale,
      sy: -offset.y / scale,
      sw: frame.width / scale,
      sh: frame.height / scale,
    })
  }

  const title = kind === 'banner' ? labels.cropBanner : labels.cropAvatar
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-3xl bg-white p-5 shadow-elevated outline-none sm:p-6"
        style={{ maxWidth: frame.width + 48 }}
      >
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        <p className="mt-1 text-xs text-steel">{labels.cropHint}</p>

        <div
          className={`relative mx-auto mt-4 touch-none select-none overflow-hidden bg-paper ring-1 ring-line focus-visible:ring-2 focus-visible:ring-ink ${kind === 'banner' ? 'rounded-2xl' : 'rounded-[2rem]'} ${busy ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'}`}
          style={{ width: frame.width, height: frame.height }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
          tabIndex={0}
          aria-label={labels.cropHint}
        >
          <img
            src={src}
            alt=""
            draggable="false"
            className="pointer-events-none absolute max-w-none"
            style={{
              left: offset.x,
              top: offset.y,
              width: bitmap.width * baseScale * zoom,
              height: bitmap.height * baseScale * zoom,
            }}
          />
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.65)]" />
        </div>

        <label className="mt-4 flex items-center gap-3 text-xs font-semibold text-ink">
          <span className="shrink-0">{labels.zoom}</span>
          <input
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={zoom}
            disabled={busy}
            onChange={(e) => changeZoom(Number(e.target.value))}
            className="h-11 w-full accent-ink"
          />
        </label>

        {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost min-h-11 rounded-full px-5">{labels.cancel}</button>
          <button type="button" onClick={save} disabled={busy} className="btn-heat min-h-11 rounded-full px-6">
            {busy ? labels.uploading : labels.save}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Upload / change / remove the profile photo or banner.
 * variant: 'avatarButton' (small round camera button), 'bannerButton' (pill on the banner), 'panel' (settings block)
 */
export default function ProfileImageUploader({ kind, userId, currentPath = null, variant = 'panel', fallbackLetter = '' }) {
  const { t } = useLang()
  const labels = t.profileMedia
  const router = useRouter()
  const inputRef = useRef(null)
  const [picked, setPicked] = useState(null) // { bitmap, src }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => () => { if (picked?.src) URL.revokeObjectURL(picked.src) }, [picked])
  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(timer)
  }, [notice])

  const close = useCallback(() => {
    picked?.bitmap?.close?.()
    setPicked(null)
    setError('')
  }, [picked])

  async function onFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setError('')
    setNotice('')
    if (!file) return
    if (!ACCEPTED.includes(file.type)) return setNotice(labels.errType)
    if (file.size > MAX_INPUT_BYTES) return setNotice(labels.errSize)
    try {
      const bitmap = await createImageBitmap(file)
      if (!bitmap.width || !bitmap.height) throw new Error('empty image')
      setPicked({ bitmap, src: URL.createObjectURL(file) })
    } catch (err) {
      console.error('Profile image could not be read:', err)
      setNotice(labels.errRead)
    }
  }

  async function upload(crop) {
    if (!picked) return
    setBusy(true)
    setError('')
    const spec = PROFILE_IMAGE_SPECS[kind]
    const supabase = createClient()
    let path = null
    try {
      const canvas = document.createElement('canvas')
      canvas.width = spec.width
      canvas.height = spec.height
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(picked.bitmap, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height)
      const encoded = await encode(canvas)
      path = `${userId}/${kind}-${crypto.randomUUID()}.${encoded.ext}`
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, encoded.blob, {
        contentType: encoded.type,
        cacheControl: '31536000',
        upsert: false,
      })
      if (uploadError) throw uploadError
      const result = await setProfileImage(kind, path)
      if (!result?.ok) throw new Error('Profile could not be updated')
      path = null
      close()
      setNotice(labels.saved)
      router.refresh()
    } catch (err) {
      console.error('Profile image upload failed:', err)
      if (path) await supabase.storage.from('avatars').remove([path]).catch(() => {})
      setError(labels.errUpload)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setNotice('')
    try {
      const result = await setProfileImage(kind, null)
      if (!result?.ok) throw new Error('remove failed')
      setNotice(labels.removed)
      router.refresh()
    } catch (err) {
      console.error('Profile image removal failed:', err)
      setNotice(labels.errUpload)
    } finally {
      setBusy(false)
    }
  }

  const input = (
    <input ref={inputRef} type="file" accept={ACCEPTED.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
  )
  const modal = picked && (
    <CropModal kind={kind} bitmap={picked.bitmap} src={picked.src} labels={labels} busy={busy} error={error} onCancel={busy ? () => {} : close} onSave={upload} />
  )
  const toast = notice && (
    <span role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2 text-center text-sm font-semibold text-white shadow-elevated lg:bottom-8">
      {notice}
    </span>
  )
  const open = () => { if (!busy) inputRef.current?.click() }

  if (variant === 'avatarButton') {
    return (
      <>
        {input}
        <button
          type="button"
          onClick={open}
          disabled={busy}
          aria-label={labels.changeAvatar}
          title={labels.changeAvatar}
          className="absolute -bottom-1.5 -right-1.5 z-10 grid h-10 w-10 place-items-center rounded-full border-[3px] border-white bg-ink text-white shadow-md transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60"
        >
          <CameraIcon className="h-4 w-4" />
        </button>
        {modal}
        {toast}
      </>
    )
  }

  if (variant === 'bannerButton') {
    return (
      <>
        {input}
        <button
          type="button"
          onClick={open}
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-black/45 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
        >
          <CameraIcon className="h-4 w-4" />
          <span>{currentPath ? labels.changeBanner : labels.addBanner}</span>
        </button>
        {modal}
        {toast}
      </>
    )
  }

  const src = profileImageUrl(currentPath)
  const isBanner = kind === 'banner'
  return (
    <div className={`flex gap-4 ${isBanner ? 'flex-col' : 'items-center'}`}>
      {input}
      <div
        className={`relative grid shrink-0 place-items-center overflow-hidden font-extrabold text-heat ${isBanner ? 'aspect-[3/1] w-full rounded-2xl bg-gradient-to-r from-[#66ACF6] via-[#89C3FA] to-[#0F172A]' : 'h-20 w-20 rounded-2xl bg-ink text-3xl'}`}
      >
        {!isBanner && !src && <span aria-hidden="true">{fallbackLetter}</span>}
        {src && <img src={src} alt={isBanner ? labels.banner : labels.avatar} className="absolute inset-0 h-full w-full object-cover" />}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">{isBanner ? labels.banner : labels.avatar}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={open} disabled={busy} className="btn min-h-11 rounded-full px-4 text-sm">
            <CameraIcon className="h-4 w-4" />
            <span>{src ? labels.change : isBanner ? labels.addBanner : labels.addAvatar}</span>
          </button>
          {src && (
            <button type="button" onClick={remove} disabled={busy} className="btn-ghost min-h-11 rounded-full px-4 text-sm">
              {busy ? labels.removing : labels.remove}
            </button>
          )}
        </div>
      </div>
      {modal}
      {toast}
    </div>
  )
}
