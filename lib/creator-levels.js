const CREATOR_LEVELS = [
  { key: 'apprentice', min: 0, next: 50, cls: 'border border-line bg-white text-ink' },
  { key: 'maker', min: 50, next: 200, cls: 'bg-emerald-500 text-white' },
  { key: 'expert', min: 200, next: 500, cls: 'bg-heat text-ink' },
  { key: 'legend', min: 500, next: null, cls: 'bg-ink text-heat' },
]

export function getCreatorLevel(reputation = 0) {
  return [...CREATOR_LEVELS].reverse().find((level) => reputation >= level.min) || CREATOR_LEVELS[0]
}

export function getCreatorLevelProgress(reputation, level) {
  if (!level.next) return 100
  return Math.min(100, Math.max(4, Math.round(((reputation - level.min) / (level.next - level.min)) * 100)))
}
