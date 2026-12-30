import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveNotificationPreferences } from '@/app/actions-social'
import { updateProfile } from '@/app/actions4'
import PageBanner from '@/components/PageBanner'
import ProfileImageUploader from '@/components/ProfileImageUploader'
import { setStatus } from '@/app/actions-status'
import { QuietModeToggle } from '@/components/QuietMode'
import AvatarFill from '@/components/AvatarFill'
import { CheckIcon, FolderIcon, SettingsIcon, ShoppingBagIcon } from '@/components/Icons'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

const PREFERENCE_KEYS = ['projects', 'messages', 'community', 'marketplace', 'social']

export function generateMetadata() {
  return getPageMetadata('settings', { path: '/settings', robots: { index: false, follow: false } })
}

export default async function Settings({ searchParams = {} }) {
  const supabase = createClient()
  const dictionaries = getServerDict()
  const t = dictionaries.platform.settings
  const collaborationT = dictionaries.projects.profile
  const preferencesT = dictionaries.platform.preferences
  const pm = dictionaries.profileMedia
  const st = dictionaries.studio
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Settings auth check failed:', authError)
  if (!user) redirect('/login')

  const [profileResult, preferencesResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('notification_preferences')
      .select('projects,messages,community,marketplace,social')
      .eq('user_id', user.id)
      .maybeSingle(),
  ])
  if (profileResult.error) console.error('Settings profile query failed:', profileResult.error)
  if (preferencesResult.error) console.error('Notification preferences query failed:', preferencesResult.error)
  const profile = profileResult.data
  if (!profile) notFound()
  const preferences = preferencesResult.data || Object.fromEntries(PREFERENCE_KEYS.map((key) => [key, true]))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageBanner
        title={t.title}
        subtitle={t.subtitle}
        icon={SettingsIcon}
        action={<Link href={`/u/${profile.username}`} className="btn-ghost min-h-11 rounded-full">{t.back}</Link>}
      />

      <div className="grid gap-6 md:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          <section id="profile-images" className="card scroll-mt-24 space-y-6 rounded-3xl p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-extrabold text-ink">{pm.sectionTitle}</h2>
              <p className="mt-1 text-sm text-steel">{pm.sectionHint}</p>
            </div>
            <ProfileImageUploader kind="avatar" userId={user.id} currentPath={profile.avatar_path} fallbackLetter={profile.username[0].toUpperCase()} />
            <ProfileImageUploader kind="banner" userId={user.id} currentPath={profile.banner_path} />
          </section>

          <section id="status" className="card scroll-mt-24 rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-ink">{st.statusTitle}</h2>
            <p className="mt-1 text-sm text-steel">{st.statusHint}</p>
            <form action={setStatus} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input name="status" maxLength={80} defaultValue={profile.status_text || ''} placeholder={st.statusPlaceholder} className="input min-h-11 flex-1" />
              <button className="btn min-h-11 rounded-full px-5">{st.statusSave}</button>
            </form>
            {profile.status_text ? (
              <form action={setStatus} className="mt-2">
                <input type="hidden" name="clear" value="1" />
                <button className="min-h-11 text-xs font-semibold text-steel underline hover:text-ink">{st.statusClear}</button>
              </form>
            ) : null}
          </section>

          <section id="quiet-mode" className="card scroll-mt-24 rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-ink">{dictionaries.dashboard.quietTitle}</h2>
            <p className="mt-1 text-sm text-steel">{dictionaries.dashboard.quietBody}</p>
            <QuietModeToggle label={dictionaries.dashboard.quietLabel} />
          </section>

          <form action={updateProfile} className="card rounded-3xl space-y-5 p-6 sm:p-8">
            <div className="flex items-center gap-4 border-b border-line pb-5">
              <div className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-ink text-2xl font-extrabold text-heat">
                <AvatarFill path={profile.avatar_path} letter={profile.username[0].toUpperCase()} />
              </div>
              <div>
                <p className="font-extrabold text-ink">{profile.display_name || profile.username}</p>
                <p className="font-mono text-xs text-steel">@{profile.username}</p>
              </div>
            </div>

            <label className="block text-sm font-semibold text-ink">
              {t.displayName}
              <input name="display_name" defaultValue={profile.display_name || ''} maxLength={60} placeholder={t.displayNamePlaceholder} className="input mt-1.5" />
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t.bio}
              <textarea name="bio" rows={4} defaultValue={profile.bio || ''} maxLength={300} placeholder={t.bioPlaceholder} className="input mt-1.5" />
            </label>
            <label className="block text-sm font-semibold text-ink">
              {collaborationT.skills}
              <input name="skills" defaultValue={(profile.skills || []).join(', ')} maxLength={1200} className="input mt-1.5" />
              <span className="mt-1 block text-xs font-normal text-steel">{collaborationT.skillsHint}</span>
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
              <input type="checkbox" name="collaboration_open" defaultChecked={profile.collaboration_open} className="h-5 w-5 accent-ink" />
              {collaborationT.collaborationOpen}
            </label>
            <label className="block text-sm font-semibold text-ink">
              {collaborationT.portfolio}
              <textarea name="portfolio_links" rows={4} defaultValue={(profile.portfolio_links || []).join('\n')} maxLength={20490} className="input mt-1.5" />
              <span className="mt-1 block text-xs font-normal text-steel">{collaborationT.portfolioHint}</span>
            </label>
            {searchParams.kaydedildi && (
              <p role="status" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700">
                <CheckIcon className="h-4 w-4" />
                <span>{collaborationT.saved}</span>
              </p>
            )}
            {searchParams.error === 'profile' && (
              <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700">{collaborationT.error}</p>
            )}
            <button className="btn min-h-11 w-full rounded-full">{t.save}</button>
          </form>

          <section className="card rounded-3xl p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-extrabold text-ink">{preferencesT.title}</h2>
              <p className="mt-1 text-sm text-steel">{preferencesT.subtitle}</p>
            </div>
            {preferencesResult.error ? (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{preferencesT.loadError}</p>
            ) : (
              <form action={saveNotificationPreferences} className="mt-4 space-y-2">
                {PREFERENCE_KEYS.map((key) => (
                  <label key={key} className="flex min-h-12 items-center gap-3 rounded-xl border border-line p-3 text-sm font-medium text-ink">
                    <input type="checkbox" name={key} defaultChecked={preferences[key]} className="h-5 w-5 shrink-0 accent-ink" />
                    {preferencesT[key]}
                  </label>
                ))}
                {searchParams.notifications === 'saved' && (
                  <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{preferencesT.saved}</p>
                )}
                {searchParams.notifications === 'failed' && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{preferencesT.error}</p>
                )}
                <button className="btn min-h-11 w-full rounded-full">{preferencesT.save}</button>
              </form>
            )}
          </section>
        </div>

        <aside>
          <div className="card rounded-3xl p-5">
            <h2 className="text-sm font-extrabold text-ink">{t.shortcuts}</h2>
            <div className="mt-3 space-y-2">
              <Link href="/dashboard" className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-paper/60 p-3 text-xs font-semibold text-ink hover:bg-white">
                <SettingsIcon className="h-4 w-4 text-heat-dark" />
                <span>{dictionaries.dashboard.title}</span>
              </Link>
              <Link href="/projects" className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-paper/60 p-3 text-xs font-semibold text-ink hover:bg-white">
                <FolderIcon className="h-4 w-4 text-heat-dark" />
                <span>{t.projects}</span>
              </Link>
              <Link href="/orders" className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-paper/60 p-3 text-xs font-semibold text-ink hover:bg-white">
                <ShoppingBagIcon className="h-4 w-4 text-heat-dark" />
                <span>{t.orders}</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
