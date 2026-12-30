'use client'
import { useState } from 'react'
import { createPost } from '@/app/actions2'
import { useMediaForm } from '@/lib/use-media-form'
import MediaUploader from './MediaUploader'
import { useLang } from './LanguageProvider'
import { PlusIcon } from './Icons'

export default function CommunityComposer({ topic, communityId = null }) {
  const { t: dict } = useLang()
  const t = dict.community.composer
  const [images, setImages] = useState([])
  const [imagesBusy, setImagesBusy] = useState(false)
  const mediaForm = useMediaForm(images)
  const topics = [
    { value: 'genel', label: t.topics.general },
    { value: 'yardim', label: t.topics.help },
    { value: 'geri_bildirim', label: t.topics.feedback },
    { value: 'vitrin', label: t.topics.showcase },
  ]
  const formError = mediaForm.error
    ? (mediaForm.errorCode === 'rate_limited' ? dict.limits.rateLimited : t.error)
    : ''

  return (
    <details className="card rounded-3xl p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between font-bold text-ink">
        <span className="inline-flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-heat text-ink">
            <PlusIcon className="h-4 w-4" />
          </span>
          <span>{t.open}</span>
        </span>
        <span className="text-xs font-medium text-steel">{t.close}</span>
      </summary>
      <form onSubmit={(event) => mediaForm.submit(event, (formData) => createPost(null, formData))} className="mt-4 space-y-3 border-t border-line pt-4">
        {communityId && <input type="hidden" name="community_id" value={communityId} />}
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <label className="sr-only" htmlFor="community-post-title">{t.titleLabel}</label>
          <input id="community-post-title" name="title" required minLength={3} maxLength={140} placeholder={t.titlePlaceholder} className="input" />
          <label className="sr-only" htmlFor="community-post-topic">{t.topicLabel}</label>
          <select id="community-post-topic" name="topic" className="input" defaultValue={topic || 'genel'}>
            {topics.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <label className="sr-only" htmlFor="community-post-body">{t.bodyLabel}</label>
        <textarea id="community-post-body" name="body" required minLength={5} maxLength={8000} rows={4} placeholder={t.bodyPlaceholder} className="input" />
        <MediaUploader images={images} onChange={setImages} onBusyChange={setImagesBusy} disabled={mediaForm.pending} />
        {formError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{formError}</p>}
        <button disabled={mediaForm.pending || imagesBusy} className="btn rounded-full px-6">
          {mediaForm.pending ? t.publishing : t.publish}
        </button>
      </form>
    </details>
  )
}
