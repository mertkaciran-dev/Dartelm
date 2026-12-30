import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createCommunity } from '@/app/actions-communities'
import PageBanner from '@/components/PageBanner'
import { getServerDict } from '@/lib/i18n-server'
import { createClient } from '@/lib/supabase/server'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('communityCreate', { path: '/communities/new', robots: { index: false, follow: false } })
}

export default async function CreateCommunityPage({ searchParams = {} }) {
  const supabase = createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) console.error('Create-community auth check failed:', error)
  if (!user) redirect(`/login?next=${encodeURIComponent('/communities/new')}`)

  const t = getServerDict().community.create
  const knownErrors = ['name', 'slug', 'description', 'url', 'duplicate', 'failed']
  const errorKey = knownErrors.includes(searchParams.error) ? searchParams.error : null
  const errorText = errorKey === 'duplicate'
    ? t.errors.duplicate
    : errorKey
      ? t.errors[errorKey]
      : ''

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageBanner title={t.title} subtitle={t.subtitle} />
      <form action={createCommunity} className="card space-y-4 rounded-3xl p-5 sm:p-8">
        <div>
          <label htmlFor="community-name" className="mb-1.5 block text-sm font-semibold text-ink">{t.name}</label>
          <input id="community-name" name="name" required minLength={3} maxLength={80} autoComplete="organization" placeholder={t.namePlaceholder} className="input" />
        </div>
        <div>
          <label htmlFor="community-slug" className="mb-1.5 block text-sm font-semibold text-ink">{t.slug}</label>
          <input id="community-slug" name="slug" required minLength={3} maxLength={48} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t.slugPlaceholder} className="input" />
        </div>
        <div>
          <label htmlFor="community-description" className="mb-1.5 block text-sm font-semibold text-ink">{t.description}</label>
          <textarea id="community-description" name="description" maxLength={2000} rows={4} placeholder={t.descriptionPlaceholder} className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="community-avatar" className="mb-1.5 block text-sm font-semibold text-ink">{t.avatar}</label>
            <input id="community-avatar" name="avatar_url" type="url" inputMode="url" autoComplete="url" placeholder="https://" className="input" />
          </div>
          <div>
            <label htmlFor="community-cover" className="mb-1.5 block text-sm font-semibold text-ink">{t.cover}</label>
            <input id="community-cover" name="cover_url" type="url" inputMode="url" autoComplete="url" placeholder="https://" className="input" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="community-category" className="mb-1.5 block text-sm font-semibold text-ink">{t.category}</label>
            <input id="community-category" name="category" required minLength={1} maxLength={80} placeholder={t.categoryPlaceholder} className="input" />
          </div>
          <div>
            <label htmlFor="community-visibility" className="mb-1.5 block text-sm font-semibold text-ink">{t.privacy}</label>
            <select id="community-visibility" name="visibility" required defaultValue="public" className="input">
              <option value="public">{t.public}</option>
              <option value="approval">{t.approval}</option>
              <option value="private">{t.private}</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="community-rules" className="mb-1.5 block text-sm font-semibold text-ink">{t.rules}</label>
          <textarea id="community-rules" name="rules" maxLength={10000} rows={5} placeholder={t.rulesPlaceholder} className="input" />
        </div>
        {errorText && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{errorText}</p>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href="/communities" className="inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold text-steel hover:bg-paper">{t.back}</Link>
          <button className="btn min-h-11 rounded-full px-6">{t.submit}</button>
        </div>
      </form>
    </div>
  )
}
