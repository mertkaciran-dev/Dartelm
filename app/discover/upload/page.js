'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { UploadIcon } from '@/components/Icons'
import MediaUploader from '@/components/MediaUploader'
import MediaCarousel from '@/components/MediaCarousel'
import { uploadMediaFiles, removeMediaUploads } from '@/lib/media-client'
import { useLang } from '@/components/LanguageProvider'

export default function Upload() {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const { t: dict } = useLang()
  const mediaText = dict.media
  const t = dict.uploadPage
  const [ideas, setIdeas] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [imagesBusy, setImagesBusy] = useState(false)
  const [images, setImages] = useState([])
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [caption, setCaption] = useState('')

  useEffect(() => {
    let active = true
    async function loadIdeas() {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError) {
        console.error('Could not verify discover uploader session:', authError)
        setError(t.sessionError)
        return
      }
      if (!user) return router.push('/login')
      const { data, error: queryError } = await supabase.from('ideas').select('id,title').eq('author_id', user.id).order('created_at', { ascending: false })
      if (queryError) {
        console.error('Could not load discover idea options:', queryError)
        setError(t.ideasError)
        return
      }
      if (active) setIdeas(data || [])
    }
    loadIdeas()
    return () => { active = false }
  }, [router, supabase])

  function onFileSelect(selected) {
    if (!selected) return
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(selected.type) || selected.size > 50 * 1024 * 1024) {
      setError(t.tooLarge)
      return
    }
    setError('')
    setFile(selected)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(selected))
  }

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  async function submit(e) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setError('')
    if (file && images.length) return setError(mediaText.selectOne)
    if (!file && !images.length) return setError(mediaText.required)
    setBusy(true)
    let uploadedImages = []
    let videoPath = ''
    let videoId = ''
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) throw new Error('Authentication required')
      uploadedImages = await uploadMediaFiles(images, supabase, user.id)
      let videoUrl = null
      if (file) {
        const ext = file.type === 'video/quicktime' ? 'mov' : file.type.split('/')[1]
        videoPath = `${user.id}/${crypto.randomUUID()}.${ext}`
        const uploadResult = await supabase.storage.from('videos').upload(videoPath, file, { contentType: file.type })
        if (uploadResult.error) throw uploadResult.error
        videoUrl = supabase.storage.from('videos').getPublicUrl(videoPath).data.publicUrl
      }

      const { data: video, error: dbError } = await supabase.from('videos').insert({
        author_id: user.id,
        video_url: videoUrl,
        caption: caption.trim().slice(0, 300),
        idea_id: formData.get('idea_id') || null,
      }).select('id').single()
      if (dbError || !video) throw dbError || new Error('Could not create Discover post')
      videoId = video.id

      if (uploadedImages.length) {
        const mediaRows = uploadedImages.map((item) => ({
          owner_id: user.id,
          entity_type: 'video',
          entity_id: video.id,
          url: supabase.storage.from('media').getPublicUrl(item.path).data.publicUrl,
          position: item.position,
          alt: item.alt,
        }))
        const { error: mediaError } = await supabase.from('media').insert(mediaRows)
        if (mediaError) throw mediaError
      }
      router.push('/discover')
      router.refresh()
    } catch (cause) {
      console.error('Could not publish Discover media:', cause)
      if (videoId) {
        const { error: deleteError } = await supabase.from('videos').delete().eq('id', videoId)
        if (deleteError) console.error('Could not remove incomplete Discover post:', deleteError)
      }
      await removeMediaUploads(supabase, uploadedImages)
      if (videoPath) {
        const { error: removeError } = await supabase.storage.from('videos').remove([videoPath])
        if (removeError) console.error('Could not remove incomplete video upload:', removeError)
      }
      setError(cause.message === 'Authentication required' ? t.sessionError : mediaText.uploadError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/discover" className="text-sm text-steel hover:text-ink">← {dict.kesfet.title}</Link>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">{t.title}</h1>
      <p className="mt-1 text-sm text-steel">{t.subtitle}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_16rem]">
        <form onSubmit={submit} className="card space-y-5 p-6">
          <div>
            <label className="block text-sm font-semibold text-ink">{t.video}</label>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onFileSelect(e.dataTransfer.files?.[0]) }}
              className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-paper/60 px-6 py-8 text-center transition-colors hover:border-ink/40 hover:bg-paper"
            >
              <UploadIcon className="h-8 w-8 text-steel" />
              <span className="mt-2 text-sm font-semibold text-ink">
                {file ? file.name : t.chooseVideo}
              </span>
              <span className="mt-1 text-xs text-steel">
                {file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : t.formats}
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => onFileSelect(e.target.files?.[0])}
              />
            </label>
          </div>

          <MediaUploader images={images} onChange={setImages} onBusyChange={setImagesBusy} disabled={busy} />

          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-ink">{t.description}</label>
              <span className="font-mono text-xs text-steel">{caption.length}/300</span>
            </div>
            <textarea
              name="caption"
              rows={3}
              maxLength={300}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t.descriptionPlaceholder}
              className="input mt-1.5"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink">{t.linkedIdea}</label>
            <select name="idea_id" className="input mt-1.5">
              <option value="">{t.noIdea}</option>
              {ideas.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
          </div>

          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <button disabled={busy || imagesBusy} className="btn w-full py-2.5">
            {busy ? t.publishing : t.publish}
          </button>
        </form>

        <div className="card flex flex-col items-center justify-center p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-steel">{t.preview}</p>
          {preview ? (
            <video src={preview} controls muted className="aspect-[9/16] w-full rounded-xl bg-black object-cover" />
          ) : images.length ? (
            <MediaCarousel
              images={images.map((image, index) => ({
                id: image.id,
                url: image.preview,
                alt: image.alt,
                position: index,
              }))}
              className="aspect-[9/16] w-full"
              fit="contain"
            />
          ) : (
            <div className="grid aspect-[9/16] w-full place-items-center rounded-xl border border-dashed border-line bg-paper/70 p-4 text-center text-xs text-steel">
              {t.previewHint}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
