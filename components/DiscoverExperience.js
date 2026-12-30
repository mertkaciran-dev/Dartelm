'use client'
import './discover.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { loadMoreVideos, toggleVideoLike, toggleVideoSave } from '@/app/actions3'
import { useLang } from './LanguageProvider'
import { discoverDict } from '@/lib/i18n-discover'
import AvatarFill from './AvatarFill'
import VerifiedBadge from './VerifiedBadge'
import BreakReminder from './BreakReminder'
import { BookmarkIcon, CommentIcon, CompassIcon, HeartIcon, LightbulbIcon, PlusIcon } from './Icons'
import { formatTime, PlayGlyph } from './discover-ui'

const DiscoverPlayer = dynamic(() => import('./DiscoverPlayer'), { ssr: false })

const NEW_MS = 3 * 24 * 60 * 60 * 1000

function useInView(ref, rootMargin = '300px') {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || inView) return undefined
    if (!('IntersectionObserver' in window)) { setInView(true); return undefined }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); observer.disconnect() }
    }, { rootMargin })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, inView, rootMargin])
  return inView
}

function Tile({ video, state, index, onOpen, d, isNew }) {
  const box = useRef(null)
  const vid = useRef(null)
  const inView = useInView(box)
  const [duration, setDuration] = useState(null)
  const [ready, setReady] = useState(false)
  const name = video.profiles?.username || ''
  const image = !video.video_url ? video.media?.[0]?.url : null

  function preview(play) {
    const el = vid.current
    if (!el || !window.matchMedia('(hover: hover)').matches) return
    if (play) { el.currentTime = 0; el.play().catch(() => {}) } else { el.pause(); el.currentTime = Math.min(2, (el.duration || 4) / 2) }
  }

  return (
    <article
      ref={box}
      className="dx-tile dx-fade-in group relative flex flex-col"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
      onMouseEnter={() => preview(true)}
      onMouseLeave={() => preview(false)}
    >
      <div className="dx-tile-media relative aspect-[9/16] overflow-hidden rounded-2xl bg-ink shadow-soft ring-1 ring-black/5 group-hover:shadow-elevated">
        {!ready && <div className="dx-skeleton absolute inset-0" aria-hidden="true" />}
        {video.video_url ? (
          inView && (
            <video
              ref={vid}
              src={`${video.video_url}#t=2`}
              muted
              playsInline
              loop
              preload="metadata"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onLoadedData={() => setReady(true)}
              tabIndex={-1}
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )
        ) : image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" onLoad={() => setReady(true)} className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" aria-hidden="true" />

        <div className="pointer-events-none absolute left-2 right-2 top-2 flex items-start justify-between gap-1">
          <div className="flex flex-wrap gap-1">
            {isNew && <span className="rounded-full bg-heat px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink">{d.newBadge}</span>}
            {video.ideas && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                <LightbulbIcon className="h-3 w-3" />{d.ideaVideo}
              </span>
            )}
          </div>
          {duration ? <span className="rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-md">{formatTime(duration)}</span> : null}
        </div>

        <div className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden="true">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-white/20 text-white ring-1 ring-white/40 backdrop-blur-md">
            <PlayGlyph className="ml-0.5 h-6 w-6" />
          </span>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2.5 text-white">
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="count-metric inline-flex items-center gap-1"><HeartIcon filled={state.liked} className={`h-3.5 w-3.5 ${state.liked ? 'text-heat' : ''}`} />{state.n}</span>
            <span className="inline-flex items-center gap-1"><CommentIcon className="h-3.5 w-3.5" />{state.c}</span>
            {state.saved && <BookmarkIcon filled className="h-3.5 w-3.5 text-heat" />}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpen(index)}
          aria-label={d.openVideo.replace('{name}', video.caption || `@${name}`)}
          className="absolute inset-0 z-10 rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-heat/60"
        />
      </div>

      <div className="mt-2.5 flex items-start gap-2 px-0.5">
        <Link href={`/u/${name}`} className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-ink text-[11px] font-extrabold text-heat ring-2 ring-white">
          <AvatarFill path={video.profiles?.avatar_path} letter={name[0]?.toUpperCase() || '?'} />
        </Link>
        <div className="min-w-0 flex-1">
          {video.caption ? <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink">{video.caption}</p> : null}
          <Link href={`/u/${name}`} className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-steel hover:text-ink">
            <span className="truncate">@{name}</span>
            <VerifiedBadge badge={video.profiles?.badge} className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
      </div>
    </article>
  )
}

function Featured({ video, onOpen, d }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.play().catch(() => {})
  }, [])
  if (!video) return null
  const name = video.profiles?.username || ''
  return (
    <div className="relative mx-auto hidden w-[230px] shrink-0 md:block lg:w-[250px]">
      <div className="absolute -inset-3 rounded-[30px] bg-gradient-to-br from-heat/40 via-heat/5 to-transparent blur-xl" aria-hidden="true" />
      <div className="relative aspect-[9/16] overflow-hidden rounded-[26px] bg-black shadow-2xl ring-1 ring-white/15">
        {video.video_url && (
          <video ref={ref} src={video.video_url} muted playsInline loop preload="metadata" aria-hidden="true" tabIndex={-1} className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/40" aria-hidden="true" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
          <span className="relative flex h-1.5 w-1.5"><span className="dx-ping absolute inline-flex h-full w-full rounded-full bg-heat" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-heat" /></span>
          {d.featured}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
          <p className="flex items-center gap-1 text-xs font-bold">@{name}<VerifiedBadge badge={video.profiles?.badge} className="h-3.5 w-3.5" /></p>
          {video.caption ? <p className="mt-1 line-clamp-2 text-xs text-white/85">{video.caption}</p> : null}
        </div>
        <button type="button" onClick={onOpen} aria-label={d.openVideo.replace('{name}', video.caption || `@${name}`)} className="group absolute inset-0 rounded-[26px] focus:outline-none focus-visible:ring-4 focus-visible:ring-heat/60">
          <span className="absolute bottom-16 right-3 grid h-12 w-12 place-items-center rounded-full bg-heat text-ink shadow-xl transition-transform duration-300 group-hover:scale-110">
            <PlayGlyph className="ml-0.5 h-5 w-5" />
          </span>
        </button>
      </div>
    </div>
  )
}

export default function DiscoverExperience({ videos: initialVideos, loggedIn, hasMore: initialHasMore, loadFailed, stats }) {
  const { lang } = useLang()
  const d = discoverDict(lang)
  const [items, setItems] = useState(initialVideos)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('new')
  const [player, setPlayer] = useState(null) // { ids, index, fromHash }
  const [now, setNow] = useState(null)
  const [st, setSt] = useState(() => Object.fromEntries(initialVideos.map((v) => [v.id, { liked: v.liked, n: v.like_count || 0, saved: v.saved, c: v.comment_count || 0 }])))
  const pending = useRef(new Set())
  const loadingRef = useRef(false)
  const sentinel = useRef(null)

  useEffect(() => { setNow(Date.now()) }, [])

  useEffect(() => {
    setSt((current) => {
      const next = { ...current }
      items.forEach((v) => { if (!next[v.id]) next[v.id] = { liked: v.liked, n: v.like_count || 0, saved: v.saved, c: v.comment_count || 0 } })
      return next
    })
  }, [items])

  const visible = useMemo(() => {
    let list = items
    if (filter === 'ideas') list = list.filter((v) => v.ideas)
    if (filter === 'saved') list = list.filter((v) => st[v.id]?.saved)
    if (sort === 'top') list = [...list].sort((a, b) => (st[b.id]?.n || 0) - (st[a.id]?.n || 0) || (st[b.id]?.c || 0) - (st[a.id]?.c || 0))
    return list
  }, [items, filter, sort, st])

  const byId = useMemo(() => Object.fromEntries(items.map((v) => [v.id, v])), [items])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingRef.current) return
    loadingRef.current = true
    setLoadingMore(true)
    setLoadError(false)
    try {
      const result = await loadMoreVideos(items.length)
      setItems((current) => {
        const seen = new Set(current.map((v) => v.id))
        return [...current, ...result.videos.filter((v) => !seen.has(v.id) && v.profiles)]
      })
      setHasMore(result.hasMore)
    } catch (error) {
      console.error('Could not load more discover videos:', error)
      setLoadError(true)
    } finally {
      loadingRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, items.length])

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || loadError) return undefined
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadMore() }, { rootMargin: '600px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadError, loadMore])

  // Old share links (/discover#video-<id>) open the player straight on that video.
  useEffect(() => {
    const match = window.location.hash.match(/^#video-([0-9a-f-]{36})$/i)
    if (!match) return
    const index = initialVideos.findIndex((v) => v.id === match[1])
    if (index >= 0) setPlayer({ ids: initialVideos.map((v) => v.id), index, fromHash: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const patch = (id, value) => setSt((current) => ({ ...current, [id]: { ...current[id], ...value } }))

  const like = useCallback((id, forceOn = false) => {
    const state = st[id]
    const key = `${id}:like`
    if (!loggedIn || !state || (forceOn && state.liked) || pending.current.has(key)) return false
    pending.current.add(key)
    patch(id, { liked: !state.liked, n: Math.max(0, state.n + (state.liked ? -1 : 1)) })
    toggleVideoLike(id, state.liked)
      .catch((error) => { console.error('Could not update video like:', error); patch(id, { liked: state.liked, n: state.n }) })
      .finally(() => pending.current.delete(key))
    return true
  }, [st, loggedIn])

  const save = useCallback((id) => {
    const state = st[id]
    const key = `${id}:save`
    if (!loggedIn || !state || pending.current.has(key)) return false
    pending.current.add(key)
    patch(id, { saved: !state.saved })
    toggleVideoSave(id, state.saved)
      .catch((error) => { console.error('Could not update saved video:', error); patch(id, { saved: state.saved }) })
      .finally(() => pending.current.delete(key))
    return true
  }, [st, loggedIn])

  function open(index) {
    setPlayer({ ids: visible.map((v) => v.id), index, fromHash: false })
  }

  // Videos added by "load more" while the player is open join its list.
  const playerIds = useMemo(() => {
    if (!player) return []
    const extra = sort === 'new' && filter === 'all' ? items.map((v) => v.id).filter((id) => !player.ids.includes(id)) : []
    return [...player.ids, ...extra]
  }, [player, items, sort, filter])

  const filters = [['all', d.filterAll], ['ideas', d.filterIdeas], ...(loggedIn ? [['saved', d.filterSaved]] : [])]
  const newest = items[0]

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="dx-hero relative isolate overflow-hidden rounded-[28px] px-5 py-7 text-white shadow-elevated sm:px-8 sm:py-9 lg:px-10">
        <div className="dx-grid-bg absolute inset-0 -z-10" aria-hidden="true" />
        <div className="dx-glow dx-glow-a -left-20 -top-24 -z-10 h-72 w-72 bg-heat/35" aria-hidden="true" />
        <div className="dx-glow dx-glow-b -bottom-28 right-10 -z-10 h-80 w-80 bg-indigo-500/25" aria-hidden="true" />
        <div className="flex items-center gap-8 lg:gap-14">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-heat backdrop-blur">
              <CompassIcon className="h-3.5 w-3.5" />{d.kicker}
            </span>
            <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              <span className="bg-gradient-to-r from-white via-white to-heat bg-clip-text text-transparent">{d.title}</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">{d.heroBody}</p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => visible.length && open(0)}
                disabled={!visible.length}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-heat px-5 py-2.5 text-sm font-extrabold text-ink shadow-[0_10px_30px_-8px_rgba(227,167,47,.7)] transition hover:-translate-y-0.5 hover:bg-[#f0b53d] disabled:opacity-50"
              >
                <PlayGlyph className="h-4 w-4" />{d.watchAll}
              </button>
              <Link href={loggedIn ? '/discover/upload' : '/login'} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15">
                <PlusIcon className="h-4 w-4" />{d.upload}
              </Link>
            </div>
            <dl className="mt-7 grid max-w-md grid-cols-3 gap-2">
              {[[stats.videos, d.statVideos], [stats.creators, d.statCreators], [stats.ideas, d.statIdeas]].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5 backdrop-blur">
                  <dt className="sr-only">{label}</dt>
                  <dd className="text-2xl font-black tabular-nums text-white">{value}</dd>
                  <dd className="text-[11px] font-medium leading-tight text-white/55">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Featured video={newest} d={d} onOpen={() => { const i = visible.findIndex((v) => v.id === newest?.id); open(i >= 0 ? i : 0) }} />
        </div>
      </section>

      {loadFailed ? (
        <div role="alert" className="card p-10 text-center text-sm text-steel">
          <p>{d.loadError}</p>
          <Link href="/discover" className="btn mt-4">{d.retry}</Link>
        </div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <CompassIcon className="mx-auto h-10 w-10 text-steel/50" />
          <h2 className="mt-3 text-lg font-bold text-ink">{d.emptyTitle}</h2>
          <p className="mt-1 text-sm text-steel">{d.emptyBody}</p>
          <Link href={loggedIn ? '/discover/upload' : '/login'} className="btn mt-5">{d.uploadFirst}</Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="dx-noscroll -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label={d.filterLabel}>
              {filters.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold transition ${filter === key ? 'bg-ink text-white shadow-soft' : 'border border-line bg-white text-steel hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <BreakReminder />
              <div className="flex rounded-full border border-line bg-white p-1" role="group" aria-label={d.sortLabel}>
                {[['new', d.sortNewest], ['top', d.sortTop]].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setSort(key)} aria-pressed={sort === key} className={`min-h-8 rounded-full px-3 text-xs font-bold transition ${sort === key ? 'bg-heat text-ink' : 'text-steel hover:text-ink'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="card p-10 text-center text-sm text-steel">{filter === 'saved' ? d.emptySaved : d.emptyFilter}</div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
              {visible.map((video, index) => (
                <Tile
                  key={video.id}
                  video={video}
                  index={index}
                  state={st[video.id] || { liked: false, n: 0, saved: false, c: 0 }}
                  onOpen={open}
                  d={d}
                  isNew={now !== null && now - new Date(video.created_at).getTime() < NEW_MS}
                />
              ))}
            </div>
          )}

          <div ref={sentinel} aria-hidden="true" />
          {loadingMore && <p className="text-center text-sm text-steel" role="status">{d.loadingMore}</p>}
          {loadError && (
            <div className="text-center">
              <p role="alert" className="mb-2 text-sm text-steel">{d.loadError}</p>
              <button type="button" onClick={loadMore} className="btn">{d.retry}</button>
            </div>
          )}
        </>
      )}

      {player && (
        <DiscoverPlayer
          videos={playerIds.map((id) => byId[id]).filter(Boolean)}
          startIndex={player.index}
          fromHash={player.fromHash}
          st={st}
          loggedIn={loggedIn}
          d={d}
          onLike={like}
          onSave={save}
          onComment={(id) => setSt((current) => ({ ...current, [id]: { ...current[id], c: (current[id]?.c || 0) + 1 } }))}
          onNearEnd={() => { if (sort === 'new' && filter === 'all') loadMore() }}
          onClose={() => setPlayer(null)}
        />
      )}
    </div>
  )
}
