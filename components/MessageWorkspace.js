import ConversationList from './ConversationList'

export default function MessageWorkspace({
  threads,
  initialHasMore,
  currentUserId,
  activeUsername,
  listError = false,
  t,
  lang,
  children,
}) {
  return (
    <div className="grid min-h-[calc(100dvh-14rem)] gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <aside className={activeUsername ? 'hidden min-h-0 lg:block' : 'min-h-0'}>
        {listError && <p role="alert" className="card mb-3 p-4 text-sm text-red-700">{t.loadFailed}</p>}
        {(threads.length > 0 || activeUsername) && (
          <ConversationList
            threads={threads}
            initialHasMore={initialHasMore}
            currentUserId={currentUserId}
            activeUsername={activeUsername}
            t={t}
            lang={lang}
          />
        )}
        {!threads.length && !activeUsername && (
          <div className="card p-6 text-center">
            <p className="font-bold text-ink">{t.emptyTitle}</p>
            <p className="mt-2 text-sm text-steel">{t.emptyBody}</p>
          </div>
        )}
      </aside>
      {activeUsername ? (
        <section className="min-w-0">{children}</section>
      ) : (
        <section className="card hidden min-w-0 items-center justify-center p-8 text-center text-sm text-steel lg:flex">
          {threads.length ? t.emptyThread : t.emptyBody}
        </section>
      )}
    </div>
  )
}
