'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from './LanguageProvider'

export default function MediaCarousel({ images, className = '', fit = 'cover' }) {
  const { t: dict } = useLang()
  const t = dict.media
  const viewportRef = useRef(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [fullScreenIndex, setFullScreenIndex] = useState(null)
  const orderedImages = [...(images || [])].sort((a, b) => a.position - b.position)

  function goTo(index, fullScreen = false) {
    const nextIndex = Math.max(0, Math.min(orderedImages.length - 1, index))
    if (fullScreen) {
      setFullScreenIndex(nextIndex)
      return
    }
    const viewport = viewportRef.current
    if (!viewport) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    viewport.scrollTo({
      left: nextIndex * viewport.clientWidth,
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }

  function handleScroll() {
    const viewport = viewportRef.current
    if (viewport?.clientWidth) {
      setActiveIndex(Math.round(viewport.scrollLeft / viewport.clientWidth))
    }
  }

  useEffect(() => {
    if (fullScreenIndex === null) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(event) {
      if (event.key === 'Escape') setFullScreenIndex(null)
      if (event.key === 'ArrowLeft') setFullScreenIndex((index) => Math.max(0, index - 1))
      if (event.key === 'ArrowRight') setFullScreenIndex((index) => Math.min(orderedImages.length - 1, index + 1))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [fullScreenIndex, orderedImages.length])

  if (!orderedImages.length) return null

  return (
    <>
      <div className={`relative overflow-hidden rounded-xl bg-paper ${className}`}>
        <div
          ref={viewportRef}
          onScroll={handleScroll}
          className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
          aria-label={t.title}
        >
          {orderedImages.map((image, index) => (
            <div key={image.id} className="flex h-full w-full shrink-0 snap-center items-center justify-center">
              <button
                type="button"
                onClick={() => goTo(index, true)}
                aria-label={t.openImage.replace('{number}', String(index + 1))}
                className="h-full w-full"
              >
                <img
                  src={image.url}
                  alt={image.alt || t.emptyAlt.replace('{number}', String(index + 1))}
                  loading="lazy"
                  className="h-full w-full"
                  style={{ objectFit: fit }}
                />
              </button>
            </div>
          ))}
        </div>
        {orderedImages.length > 1 && (
          <>
            <button type="button" onClick={() => goTo(activeIndex - 1)} disabled={activeIndex === 0} aria-label={t.previous} className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg text-white hover:bg-black/75 disabled:opacity-40">‹</button>
            <button type="button" onClick={() => goTo(activeIndex + 1)} disabled={activeIndex === orderedImages.length - 1} aria-label={t.next} className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg text-white hover:bg-black/75 disabled:opacity-40">›</button>
            <div className="absolute inset-x-0 bottom-2 flex max-w-full justify-start gap-1.5 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]" role="group" aria-label={t.title}>
              {orderedImages.map((image, index) => (
                <button key={image.id} type="button" onClick={() => goTo(index)} aria-label={t.openImage.replace('{number}', String(index + 1))} aria-current={index === activeIndex ? 'step' : undefined} className="group grid h-11 w-11 place-items-center rounded-full">
                  <span className={`h-2.5 w-2.5 rounded-full shadow ${index === activeIndex ? 'bg-heat' : 'bg-white/75 group-hover:bg-white'}`} />
                </button>
              ))}
            </div>
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {t.position.replace('{current}', String(activeIndex + 1)).replace('{total}', String(orderedImages.length))}
        </span>
      </div>

      {fullScreenIndex !== null && (
        <div role="dialog" aria-modal="true" aria-label={t.title} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+3rem)]">
          <button type="button" onClick={() => setFullScreenIndex(null)} aria-label={t.close} className="absolute right-[calc(env(safe-area-inset-right)+1rem)] top-[calc(env(safe-area-inset-top)+1rem)] z-10 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25">×</button>
          {orderedImages.length > 1 && (
            <button type="button" onClick={() => goTo(fullScreenIndex - 1, true)} disabled={fullScreenIndex === 0} aria-label={t.previous} className="absolute left-[calc(env(safe-area-inset-left)+0.75rem)] top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl text-white disabled:opacity-40">‹</button>
          )}
          <img
            src={orderedImages[fullScreenIndex].url}
            alt={orderedImages[fullScreenIndex].alt || t.emptyAlt.replace('{number}', String(fullScreenIndex + 1))}
            className="max-h-full max-w-full object-contain"
          />
          {orderedImages.length > 1 && (
            <button type="button" onClick={() => goTo(fullScreenIndex + 1, true)} disabled={fullScreenIndex === orderedImages.length - 1} aria-label={t.next} className="absolute right-[calc(env(safe-area-inset-right)+0.75rem)] top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl text-white disabled:opacity-40">›</button>
          )}
          <p className="absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-sm text-white">
            {t.position.replace('{current}', String(fullScreenIndex + 1)).replace('{total}', String(orderedImages.length))}
          </p>
        </div>
      )}
    </>
  )
}
