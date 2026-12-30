'use client'
import LocalTime from './LocalTime'
import { isRateLimited } from '@/lib/rate-limit'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { loadMoreVideos, toggleVideoLike, toggleVideoSave } from '@/app/actions3'
import { createClient } from '@/lib/supabase/client'
import { useLang } from './LanguageProvider'
import MediaCarousel from './MediaCarousel'
import VerifiedBadge from './VerifiedBadge'
import {
  BookmarkIcon, CheckIcon, CommentIcon, HeartIcon,
  LightbulbIcon, ShareIcon, VolumeIcon
} from './Icons'
import AvatarFill from '@/components/AvatarFill'

function Comments({ id, loggedIn, onClose, onAdd }) {
  const supabase = useMemo(() => createClient(), [])
  const { lang, t: dict } = useLang()
  const t = dict.kesfet
  const [list, setList] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const sel = 'id,body,created_at,profiles!author_id(username,badge,avatar_path)'

  useEffect(() => {
    let active = true
    supabase
      .from('video_comments')
      .select(sel)
      .eq('video_id', id)
      .order('created_at', { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) {
          console.error('Could not load video comments:', queryError)
          setError(t.commentLoadError)
          setList([])
          return
        }
        setList(data || [])
      })
    return () => { active = false }
  }, [id, supabase, t.commentLoadError])

  async function send(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setError('')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError(t.commentSendError)
      return
    }
    const { data, error: insertError } = await supabase
      .from('video_comments')
      .insert({ video_id: id, author_id: user.id, body })
      .select(sel)
      .single()
    if (insertError) {
      console.error('Could not send video comment:', insertError)
      setError(isRateLimited(insertError) ? dict.limits.rateLimited : t.commentSendError)
      return
    }
    setList([data, ...(list || [])])
    setText('')
    onAdd()
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={t.comments} className="absolute inset-x-0 bottom-0 z-20 flex h-[70%] flex-col rounded-t-2xl border-t border-line bg-white/95 text-ink shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="font-bold">{t.comments}</h3>
        <button onClick={onClose} aria-label={t.close} className="grid h-11 w-11 place-items-center rounded-full bg-paper text-lg leading-none text-steel hover:text-ink">
          ×
        </button>
      </div>
      <ul className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
        {list === null && <li className="py-6 text-center text-steel">{t.loading}</li>}
        {list?.length === 0 && !error && <li className="py-6 text-center text-steel">{t.noComments}</li>}
        {list?.map((comment) => (
          <li key={comment.id} className="flex items-start gap-2.5">
            <Link
              href={`/u/${comment.profiles.username}`}
              className="relative overflow-hidden grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-heat"
            >
              <AvatarFill path={comment.profiles?.avatar_path} letter={comment.profiles.username[0].toUpperCase()} />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/u/${comment.profiles.username}`} className="font-semibold hover:underline">
                  @{comment.profiles.username}
                </Link>
                <span className="text-[11px] text-steel">
                  <LocalTime value={comment.created_at} mode="date" />
                </span>
              </div>
              <p className="mt-0.5 text-ink/90">{comment.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="px-4 pb-2 text-sm text-red-600">{error}</p>}
      {loggedIn ? (
        <form onSubmit={send} className="flex gap-2 border-t border-line bg-white p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={t.commentPlaceholder}
            aria-label={t.commentPlaceholder}
            className="input"
          />
          <button className="btn shrink-0">{t.send}</button>
        </form>
      ) : (
        <p className="border-t border-line bg-white p-3 text-center text-sm text-steel">
          <Link href="/login" className="font-semibold text-ink underline">{dict.nav.login}</Link>, {t.loginToComment}.
        </p>
      )}
    </div>
  )
}

export default function VideoFeed({ videos: initialVideos, loggedIn, hasMore: initiallyHasMore }) {
  const { t: dict } = useLang()
  const t = dict.kesfet
  const [muted, setMuted] = useState(true)
  const [mutePreferenceLoaded, setMutePreferenceLoaded] = useState(false)
  const [items, setItems] = useState(initialVideos)
  const [hasMore, setHasMore] = useState(initiallyHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [open, setOpen] = useState(null)
  const [paused, setPaused] = useState({})
  const [heartPop, setHeartPop] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const [shareErrorId, setShareErrorId] = useState(null)
  const [actionErrorId, setActionErrorId] = useState(null)
  const [st, setSt] = useState(() =>
    Object.fromEntries(
      initialVideos.map((video) => [video.id, {
        liked: video.liked,
        n: video.like_count,
        saved: video.saved,
        c: video.comment_count,
      }])
    )
  )
  const refs = useRef({})
  const bars = useRef({})
  const feedRef = useRef(null)
  const scrollRafRef = useRef(null)
  const activeIndexRef = useRef(0)
  const playbackVisibleRef = useRef(false)
  const loadingMoreRef = useRef(false)
  const pendingActionsRef = useRef(new Set())
  const loadMoreRef = useRef(() => {})
  const scrollToSlideRef = useRef(() => {})
  const syncPlaybackRef = useRef(() => {})
  activeIndexRef.current = activeIndex

  useEffect(() => {
    setSt((current) => {
      const next = { ...current }
      items.forEach((video) => {
        if (!next[video.id]) {
          next[video.id] = {
            liked: video.liked,
            n: video.like_count,
            saved: video.saved,
            c: video.comment_count,
          }
        }
      })
      return next
    })
  }, [items])

  useEffect(() => {
    const savedPreference = window.localStorage.getItem('dartelm-video-muted')
    if (savedPreference === 'true' || savedPreference === 'false') {
      setMuted(savedPreference === 'true')
    }
    setMutePreferenceLoaded(true)
  }, [])

  useEffect(() => {
    if (mutePreferenceLoaded) {
      window.localStorage.setItem('dartelm-video-muted', String(muted))
    }
    syncPlaybackRef.current = () => {
      const activeId = items[activeIndex]?.id
      Object.entries(refs.current).forEach(([id, video]) => {
        if (!video) return
        video.muted = muted
        if (playbackVisibleRef.current && id === activeId) {
          video.play().catch(() => {})
        } else {
          video.pause()
        }
      })
    }
    syncPlaybackRef.current()
  }, [activeIndex, items, muted, mutePreferenceLoaded])

  useEffect(() => {
    const feed = feedRef.current
    if (!feed) return
    const observer = new IntersectionObserver(([entry]) => {
      playbackVisibleRef.current = entry.isIntersecting && entry.intersectionRatio >= 0.25
      syncPlaybackRef.current()
    }, { threshold: [0, 0.25] })
    observer.observe(feed)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    function onKey(e) {
      const target = e.target
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable ||
        open
      ) return
      if (e.key.toLowerCase() === 'm') setMuted((value) => !value)
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && feedRef.current) {
        e.preventDefault()
        const direction = e.key === 'ArrowRight' ? 1 : -1
        scrollToSlideRef.current(activeIndexRef.current + direction)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  async function requestMoreVideos() {
    if (!hasMore || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadError(false)
    try {
      const result = await loadMoreVideos(items.length)
      setItems((current) => [...current, ...result.videos])
      setHasMore(result.hasMore)
    } catch (error) {
      console.error('Could not load more discover videos:', error)
      setLoadError(true)
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }
  loadMoreRef.current = requestMoreVideos

  useEffect(() => {
    if (hasMore && !loadingMore && !loadError && activeIndex >= items.length - 3) loadMoreRef.current()
  }, [activeIndex, hasMore, items.length, loadError, loadingMore])

  const patch = (id, value) => setSt((current) => ({ ...current, [id]: { ...current[id], ...value } }))

  function scrollToSlide(index) {
    const feed = feedRef.current
    if (!feed || !items.length) return
    const nextIndex = Math.max(0, Math.min(items.length - 1, index))
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    feed.scrollTo({
      left: nextIndex * feed.clientWidth,
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }
  scrollToSlideRef.current = scrollToSlide

  function handleScroll() {
    if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current)
    scrollRafRef.current = requestAnimationFrame(() => {
      const feed = feedRef.current
      if (!feed || !feed.clientWidth) return
      const nextIndex = Math.max(0, Math.min(items.length - 1, Math.round(feed.scrollLeft / feed.clientWidth)))
      setActiveIndex(nextIndex)
      scrollRafRef.current = null
    })
  }

  function like(id, forceLike = false) {
    const state = st[id]
    const actionKey = `${id}:like`
    if (!state || (forceLike && state.liked) || pendingActionsRef.current.has(actionKey)) return
    pendingActionsRef.current.add(actionKey)
    patch(id, { liked: !state.liked, n: state.n + (state.liked ? -1 : 1) })
    setActionErrorId(null)
    toggleVideoLike(id, state.liked)
      .catch((error) => {
        console.error('Could not update video like:', error)
        patch(id, { liked: state.liked, n: state.n })
        setActionErrorId(id)
        window.setTimeout(() => setActionErrorId((current) => current === id ? null : current), 3000)
      })
      .finally(() => pendingActionsRef.current.delete(actionKey))
  }

  function save(id) {
    const state = st[id]
    const actionKey = `${id}:save`
    if (!state || pendingActionsRef.current.has(actionKey)) return
    pendingActionsRef.current.add(actionKey)
    patch(id, { saved: !state.saved })
    setActionErrorId(null)
    toggleVideoSave(id, state.saved)
      .catch((error) => {
        console.error('Could not update saved video:', error)
        patch(id, { saved: state.saved })
        setActionErrorId(id)
        window.setTimeout(() => setActionErrorId((current) => current === id ? null : current), 3000)
      })
      .finally(() => pendingActionsRef.current.delete(actionKey))
  }

  async function shareVideo(id) {
    const url = new URL('/discover', window.location.origin)
    url.hash = `video-${id}`
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopiedId(id)
      setShareErrorId(null)
      window.setTimeout(() => setCopiedId(null), 1800)
    } catch (error) {
      console.error('Could not copy discover video link:', error)
      setShareErrorId(id)
      window.setTimeout(() => setShareErrorId(null), 2500)
    }
  }

  function handleDoubleClick(id) {
    if (!loggedIn) return
    like(id, true)
    setHeartPop(id)
    window.setTimeout(() => setHeartPop(null), 700)
  }

  function handleVideoClick(event, index) {
    if (index !== activeIndex) {
      scrollToSlide(index)
      return
    }
    if (event.currentTarget.paused) event.currentTarget.play().catch(() => {})
    else event.currentTarget.pause()
  }

  const rail = 'group flex min-h-11 min-w-11 flex-col items-center gap-1 text-[11px] font-semibold text-white drop-shadow'

  return (
    <div className="mx-auto max-w-[440px]">
      <div className="relative mx-auto max-w-[400px]">
        <div
          ref={feedRef}
          onScroll={handleScroll}
          className="video-feed flex h-[calc(100dvh-12rem)] min-h-[480px] max-w-[400px] snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-2xl border border-line bg-ink shadow-elevated [scrollbar-width:none]"
          aria-label={t.title}
          tabIndex={0}
        >
          {items.map((video, index) => {
            const state = st[video.id] || {
              liked: video.liked,
              n: video.like_count,
              saved: video.saved,
              c: video.comment_count,
            }
            const isPaused = paused[video.id]
            const adjacent = Math.abs(index - activeIndex) <= 1
            const profileHref = `/u/${video.profiles.username}`
            return (
              <section
                key={video.id}
                id={`video-${video.id}`}
                className="relative isolate h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-black"
                aria-label={t.slide.replace('{number}', String(index + 1))}
              >
                {video.video_url ? (
                  <video
                    ref={(el) => { refs.current[video.id] = el }}
                    src={video.video_url}
                    loop
                    playsInline
                    muted
                    preload={adjacent ? 'metadata' : 'none'}
                    onPlay={() => setPaused((current) => ({ ...current, [video.id]: false }))}
                    onPause={() => setPaused((current) => ({ ...current, [video.id]: true }))}
                    onTimeUpdate={(event) => {
                      const bar = bars.current[video.id]
                      if (bar && event.currentTarget.duration) {
                        bar.style.width = `${(event.currentTarget.currentTime / event.currentTarget.duration) * 100}%`
                      }
                    }}
                    onClick={(event) => handleVideoClick(event, index)}
                    onDoubleClick={() => handleDoubleClick(video.id)}
                    aria-label={isPaused ? t.play : t.pause}
                    className="h-full w-full cursor-pointer object-cover"
                  />
                ) : (
                  <MediaCarousel images={video.media} className="absolute inset-0 h-full w-full rounded-none" />
                )}

                {video.video_url && isPaused && index === activeIndex && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/20" aria-hidden="true">
                    <div className="grid h-14 w-14 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-6 w-6">
                        <polygon points="6 3 20 12 6 21 6 3" />
                      </svg>
                    </div>
                  </div>
                )}

                {heartPop === video.id && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
                    <HeartIcon filled className="animate-heart-pop h-20 w-20 text-heat drop-shadow-lg" />
                  </div>
                )}

                <button
                  onClick={() => setMuted((value) => !value)}
                  aria-label={muted ? t.soundOn : t.soundOff}
                  className="absolute right-3 top-3 flex min-h-11 items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/70"
                >
                  <VolumeIcon muted={muted} className="h-4 w-4" />
                  <span>{muted ? t.muted : t.audible}</span>
                </button>
                {actionErrorId === video.id && (
                  <p role="alert" className="absolute left-3 right-16 top-14 rounded-lg bg-red-950/85 px-3 py-2 text-xs text-white">
                    {t.actionError}
                  </p>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-4 pb-6 pr-20 text-white">
                  <Link href={profileHref} className="pointer-events-auto inline-flex items-center gap-2 font-bold hover:underline">
                    <span className="relative overflow-hidden grid h-8 w-8 place-items-center rounded-full bg-heat text-xs font-extrabold text-ink ring-2 ring-white/20">
                      <AvatarFill path={video.profiles?.avatar_path} letter={video.profiles.username[0].toUpperCase()} />
                    </span>
                    <span>@{video.profiles.username}</span>
                    <VerifiedBadge badge={video.profiles.badge} className="h-4 w-4" />
                  </Link>
                  {video.caption && <p className="mt-2 text-sm leading-snug text-white/95">{video.caption}</p>}
                  {video.ideas && (
                    <Link
                      href={`/ideas/${video.ideas.id}`}
                      className="pointer-events-auto mt-2.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-md bg-heat px-2.5 py-1 text-xs font-bold text-ink shadow-sm hover:bg-heat-dark"
                    >
                      <LightbulbIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{video.ideas.title}</span>
                    </Link>
                  )}
                </div>

                <div className="absolute bottom-7 right-3 flex flex-col items-center gap-3">
                  {loggedIn ? (
                    <button onClick={() => like(video.id)} aria-label={t.like} className={rail}>
                      <span className={`grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm transition-transform group-active:scale-125 ${state.liked ? 'text-heat' : 'text-white'}`}>
                        <HeartIcon filled={state.liked} className="h-5 w-5" />
                      </span>
                      <span className="count-metric">{state.n}</span>
                    </button>
                  ) : (
                    <Link href="/login" aria-label={t.like} className={rail}>
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm">
                        <HeartIcon className="h-5 w-5" />
                      </span>
                      <span className="count-metric">{state.n}</span>
                    </Link>
                  )}

                  <button onClick={() => setOpen(video.id)} aria-label={t.comments} className={rail}>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm">
                      <CommentIcon className="h-5 w-5" />
                    </span>
                    <span>{state.c}</span>
                  </button>

                  {loggedIn ? (
                    <button onClick={() => save(video.id)} aria-label={state.saved ? t.saved : t.save} className={rail}>
                      <span className={`grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm transition-transform group-active:scale-125 ${state.saved ? 'text-heat' : 'text-white'}`}>
                        <BookmarkIcon filled={state.saved} className="h-5 w-5" />
                      </span>
                      <span>{state.saved ? t.saved : t.save}</span>
                    </button>
                  ) : (
                    <Link href="/login" aria-label={t.save} className={rail}>
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm">
                        <BookmarkIcon className="h-5 w-5" />
                      </span>
                      <span>{t.save}</span>
                    </Link>
                  )}

                  <button onClick={() => shareVideo(video.id)} aria-label={t.share} className={rail}>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur-sm">
                      {copiedId === video.id ? <CheckIcon className="h-5 w-5 text-heat" /> : <ShareIcon className="h-5 w-5" />}
                    </span>
                    <span aria-live="polite">
                      {copiedId === video.id ? t.copied : shareErrorId === video.id ? t.copyError : t.share}
                    </span>
                  </button>

                  <Link href={profileHref} aria-label={t.viewProfile} className={rail}>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-sm font-bold backdrop-blur-sm">
                      @
                    </span>
                    <span>{t.viewProfile}</span>
                  </Link>
                </div>

                {video.video_url && (
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20" aria-hidden="true">
                    <div ref={(el) => { bars.current[video.id] = el }} className="h-full w-0 bg-heat transition-[width] duration-75" />
                  </div>
                )}

                {open === video.id && (
                  <Comments
                    id={video.id}
                    loggedIn={loggedIn}
                    onClose={() => setOpen(null)}
                    onAdd={() => patch(video.id, { c: state.c + 1 })}
                  />
                )}
              </section>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => scrollToSlide(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label={t.previous}
          className="absolute -left-10 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-xl text-white backdrop-blur-sm hover:bg-black/70 disabled:opacity-40 md:grid"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => scrollToSlide(activeIndex + 1)}
          disabled={activeIndex === items.length - 1}
          aria-label={t.next}
          className="absolute -right-10 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-xl text-white backdrop-blur-sm hover:bg-black/70 disabled:opacity-40 md:grid"
        >
          ›
        </button>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5 overflow-x-auto px-2 [scrollbar-width:none]" role="group" aria-label={t.title}>
        {items.map((video, index) => (
          <button
            key={video.id}
            type="button"
            onClick={() => scrollToSlide(index)}
            aria-label={t.slide.replace('{number}', String(index + 1))}
            aria-current={index === activeIndex ? 'step' : undefined}
            className="group grid h-11 w-11 shrink-0 place-items-center rounded-full"
          >
            <span className={`h-2.5 w-2.5 rounded-full transition-colors ${index === activeIndex ? 'bg-heat' : 'bg-ink/20 group-hover:bg-ink/40'}`} />
          </button>
        ))}
        <span className="sr-only" aria-live="polite">
          {t.slidePosition.replace('{current}', String(activeIndex + 1)).replace('{total}', String(items.length))}
        </span>
      </div>

      {loadingMore && <p className="mt-3 text-center text-sm text-steel" role="status">{t.loadingMore}</p>}
      {loadError && (
        <div className="mt-3 text-center">
          <p role="alert" className="mb-2 text-sm text-steel">{t.loadError}</p>
          <button
            type="button"
            onClick={() => loadMoreRef.current()}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-paper"
          >
            {t.retry}
          </button>
        </div>
      )}
    </div>
  )
}
