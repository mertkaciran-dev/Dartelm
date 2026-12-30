'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createIdea } from '@/app/actions'
import { CATEGORIES } from '@/lib/categories'
import { LightbulbIcon } from '@/components/Icons'
import MediaUploader from '@/components/MediaUploader'
import { useMediaForm } from '@/lib/use-media-form'
import { useLang } from '@/components/LanguageProvider'

export default function NewIdea() {
  const { t: dict } = useLang()
  const t = dict.ideas.create
  const [images, setImages] = useState([])
  const [imagesBusy, setImagesBusy] = useState(false)
  const mediaForm = useMediaForm(images)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/ideas" className="text-sm text-steel hover:text-ink">← {t.back}</Link>
      <h1 className="mt-3 flex items-center gap-2 text-3xl font-extrabold tracking-tight text-ink">
        <LightbulbIcon className="h-7 w-7 text-heat-dark" />
        <span>{t.title}</span>
      </h1>
      <p className="mt-1 text-sm text-steel">{t.subtitle}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_16rem]">
        <form onSubmit={(event) => mediaForm.submit(event, (formData) => createIdea(null, formData))} className="card space-y-5 p-6">
          <label className="block text-sm font-semibold text-ink">
            <span className="flex items-center justify-between">
              <span>{t.titleLabel}</span>
              <span className="font-mono text-xs font-normal text-steel">{title.length}/120</span>
            </span>
            <input
              name="title"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.titlePlaceholder}
              className="input mt-1.5"
            />
          </label>

          <label className="block text-sm font-semibold text-ink">
            <span>{t.category}</span>
            <select name="category" required className="input mt-1.5">
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{dict.ideas.categories[c.value] || c.label}</option>)}
            </select>
          </label>

          <label className="block text-sm font-semibold text-ink">
            <span className="flex items-center justify-between">
              <span>{t.description}</span>
              <span className="font-mono text-xs font-normal text-steel">{desc.length} {t.characters}</span>
            </span>
            <textarea
              name="description"
              required
              rows={6}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="input mt-1.5"
              placeholder={t.descriptionPlaceholder}
            />
          </label>

          <MediaUploader images={images} onChange={setImages} onBusyChange={setImagesBusy} disabled={mediaForm.pending} />

          {mediaForm.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{mediaForm.error}</p>}
          <button disabled={mediaForm.pending || imagesBusy} className="btn w-full py-2.5">
            {mediaForm.pending ? t.publishing : t.publish}
          </button>
        </form>

        <aside className="card h-fit space-y-3 bg-paper/60 p-5 text-xs leading-relaxed text-steel">
          <h2 className="text-sm font-bold text-ink">{t.tipsTitle}</h2>
          <ul className="list-disc space-y-2 pl-4">
            <li><strong className="text-ink">{t.problem}</strong> {t.problemHint}</li>
            <li><strong className="text-ink">{t.mvp}</strong> {t.mvpHint}</li>
            <li><strong className="text-ink">{t.question}</strong> {t.questionHint}</li>
          </ul>
        </aside>
      </div>
    </div>
  )
}
