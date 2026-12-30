'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLang } from './LanguageProvider'
import {
  CompassIcon, FolderIcon, LightbulbIcon, MessageIcon,
  PlusIcon, SearchIcon, SettingsIcon, ShoppingBagIcon,
  SparklesIcon, StoreIcon, TrophyIcon, UsersIcon
} from './Icons'

const ACTIONS = [
  { key: 'discover', href: '/discover', icon: CompassIcon, keywords: 'video discover explorar обзор' },
  { key: 'ideas', href: '/ideas', icon: LightbulbIcon, keywords: 'idea ideas идеи创意' },
  { key: 'community', href: '/community', icon: UsersIcon, keywords: 'community forum comunidad сообщество 社区' },
  { key: 'market', href: '/market', icon: StoreIcon, keywords: 'market marketplace mercado markt рынок 市场' },
  { key: 'projects', href: '/projects', icon: FolderIcon, keywords: 'project tasks proyecto aufgaben проект 项目' },
  { key: 'studyBuddy', href: '/studybuddy', icon: SparklesIcon, keywords: 'studybuddy study learn ai quiz flashcards tutor ders öğren quiz kart estudiar lernen учёба 学习' },
  { key: 'creators', href: '/creators', icon: TrophyIcon, keywords: 'makers creators autores macher авторы 创作者' },
  { key: 'messages', href: '/messages', icon: MessageIcon, keywords: 'messages chat mensajes nachrichten сообщения 消息' },
  { key: 'orders', href: '/orders', icon: ShoppingBagIcon, keywords: 'orders sales pedidos bestellungen заказы 订单' },
  { key: 'settings', href: '/settings', icon: SettingsIcon, keywords: 'settings profile ajustes einstellungen настройки 设置' },
  { key: 'newIdea', href: '/ideas/new', icon: PlusIcon, group: 'create', keywords: 'new idea crear идея 新创意' },
  { key: 'newVideo', href: '/discover/upload', icon: PlusIcon, group: 'create', keywords: 'upload video subir видео 上传' },
  { key: 'newProduct', href: '/market/new', icon: PlusIcon, group: 'create', keywords: 'sell product vender verkaufen продукт 发布产品' },
]

export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const router = useRouter()
  const { t: dict } = useLang()
  const t = dict.ui.command
  const actions = ACTIONS.map((item) => ({
    ...item,
    label: t.items[item.key] || (item.key === 'studyBuddy' ? dict.studyBuddy.entry.palette : item.key),
    group: item.group === 'create' ? t.groups.create : t.groups.pages,
  }))

  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    function onCustomOpen() {
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('dartelm:open-cmd', onCustomOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('dartelm:open-cmd', onCustomOpen)
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return actions
    return actions.filter((a) => `${a.label} ${a.keywords} ${a.group}`.toLowerCase().includes(q))
  }, [query, dict])

  useEffect(() => { setSelected(0) }, [query, open])

  function go(href) {
    setOpen(false)
    setQuery('')
    router.push(href)
  }

  function onInputKeyDown(e) {
    const total = filtered.length + (query.trim() ? 1 : 0)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((s) => (s + 1) % Math.max(1, total))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((s) => (s - 1 + Math.max(1, total)) % Math.max(1, total))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (selected < filtered.length) {
        go(filtered[selected].href)
      } else if (query.trim()) {
        go(`/search?q=${encodeURIComponent(query.trim())}`)
      }
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 pt-[max(1rem,12vh)] pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm" onClick={() => setOpen(false)}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-white shadow-elevated"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t.aria}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <SearchIcon className="h-5 w-5 text-steel" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={t.placeholder}
            className="w-full bg-transparent text-sm text-ink placeholder:text-steel/70 focus:outline-none"
          />
          <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[10px] font-semibold text-steel">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.map((item, idx) => {
            const Icon = item.icon
            const active = idx === selected
            return (
              <button
                key={item.href + item.label}
                type="button"
                onClick={() => go(item.href)}
                onMouseEnter={() => setSelected(idx)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${active ? 'bg-ink text-white' : 'text-ink hover:bg-paper'}`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? 'text-heat' : 'text-steel'}`} />
                  <span className="min-w-0 break-words font-medium">{item.label}</span>
                </span>
                <span className={`shrink-0 text-xs ${active ? 'text-white/70' : 'text-steel'}`}>{item.group}</span>
              </button>
            )
          })}
          {query.trim() && (
            <button
              type="button"
              onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
              onMouseEnter={() => setSelected(filtered.length)}
              className={`mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm ${selected === filtered.length ? 'bg-heat text-ink font-semibold' : 'text-ink hover:bg-paper'}`}
            >
              <SearchIcon className="h-4 w-4" />
              <span>{t.searchAll.replace('{query}', query.trim())}</span>
            </button>
          )}
          {filtered.length === 0 && !query.trim() && (
            <p className="py-6 text-center text-sm text-steel">{t.noResults}</p>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-line bg-paper/60 px-4 py-2 text-[11px] text-steel">
          <span>{t.keyboard}</span>
          <span className="font-mono">DARTELM Studio</span>
        </div>
      </div>
    </div>
  )
}
