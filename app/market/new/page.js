'use client'
import Link from 'next/link'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createProduct } from '@/app/actions5'
import { PRODUCT_CATS } from '@/lib/categories'
import { StoreIcon } from '@/components/Icons'
import MediaUploader from '@/components/MediaUploader'
import { useMediaForm } from '@/lib/use-media-form'
import { useLang } from '@/components/LanguageProvider'

const PRODUCT_TYPES = ['template', 'source_code', 'full_project', 'service_package']
const LICENSES = ['standard', 'extended', 'open']
const CURRENCIES = ['TRY', 'USD', 'EUR']

function ProductForm() {
  const { t: dict } = useLang()
  const t = dict.market.newProduct
  const [images, setImages] = useState([])
  const [imagesBusy, setImagesBusy] = useState(false)
  const mediaForm = useMediaForm(images)
  const searchParams = useSearchParams()
  const projectId = searchParams.get('proje') || ''
  const errorKey = searchParams.get('error')
  const error = errorKey && t.errors[errorKey] ? t.errors[errorKey] : ''

  return (
    <form onSubmit={(event) => mediaForm.submit(event, (formData) => createProduct(null, formData))} className="card space-y-5 rounded-3xl p-5 sm:p-7">
      <label className="block text-sm font-semibold text-ink">
        {t.titleLabel}
        <input name="title" required minLength={3} maxLength={120} autoComplete="off" placeholder={t.titleLabel} className="input mt-1.5" />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">
          {t.category}
          <select name="category" required defaultValue="theme" className="input mt-1.5">
            {PRODUCT_CATS.map(({ value }) => <option key={value} value={value}>{dict.market.categories[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          {t.productType}
          <select name="product_type" required defaultValue="template" className="input mt-1.5">
            {PRODUCT_TYPES.map((value) => <option key={value} value={value}>{dict.market.productTypes[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          {t.license}
          <select name="license" required defaultValue="standard" className="input mt-1.5">
            {LICENSES.map((value) => <option key={value} value={value}>{dict.market.licenses[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          {t.price}
          <input name="price" type="number" inputMode="decimal" min="0" max="21474836.47" step="0.01" defaultValue="0" required className="input mt-1.5 font-mono" />
        </label>
        <label className="block text-sm font-semibold text-ink">
          {t.currency}
          <select name="currency" defaultValue="TRY" className="input mt-1.5">
            {CURRENCIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          {t.demoUrl}
          <input name="demo_url" type="url" inputMode="url" autoComplete="url" placeholder="https://" className="input mt-1.5" />
        </label>
      </div>

      <label className="block text-sm font-semibold text-ink">
        {t.description}
        <textarea name="description" required minLength={20} maxLength={8000} rows={5} className="input mt-1.5" />
      </label>

      <label className="block text-sm font-semibold text-ink">
        {t.tags}
        <input name="technology_tags" maxLength={650} placeholder="Next.js, Supabase, Tailwind CSS" className="input mt-1.5" />
        <span className="mt-1 block text-xs font-normal text-steel">{t.tagsHint}</span>
      </label>

      <label className="block text-sm font-semibold text-ink">
        {t.versionNotes}
        <textarea name="version_notes" maxLength={5000} rows={4} className="input mt-1.5" />
      </label>

      <div className="rounded-xl bg-paper p-4 text-sm text-steel">
        {projectId ? <span>{t.project}: {projectId}</span> : <span>{t.project}: —</span>}
        <input type="hidden" name="project_id" value={projectId} />
      </div>

      <MediaUploader images={images} onChange={setImages} onBusyChange={setImagesBusy} disabled={mediaForm.pending} />
      {(error || mediaForm.error) && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error || t.errors.failed}
        </p>
      )}
      <p className="text-xs text-steel">{t.priceHint}</p>
      <button disabled={mediaForm.pending || imagesBusy} className="btn min-h-11 w-full rounded-full disabled:opacity-60">
        {mediaForm.pending ? t.creating : t.create}
      </button>
    </form>
  )
}

function ProductFormFallback() {
  const { t: dict } = useLang()
  return <div role="status" aria-label={dict.market.newProduct.creating} className="h-[42rem] animate-pulse rounded-3xl bg-paper" />
}

export default function NewProduct() {
  const { t: dict } = useLang()
  const t = dict.market.newProduct
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/market" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-steel hover:bg-paper">← {t.back}</Link>
      <header className="flex items-start gap-3">
        <StoreIcon className="mt-1 h-7 w-7 shrink-0 text-heat-dark" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t.title}</h1>
          <p className="mt-2 text-sm text-steel">{t.subtitle}</p>
        </div>
      </header>
      <Suspense fallback={<ProductFormFallback />}>
        <ProductForm />
      </Suspense>
    </div>
  )
}
