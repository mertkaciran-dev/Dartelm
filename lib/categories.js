export const CATEGORIES = [
  { value: 'web', label: 'Web' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'tool', label: 'Tool' },
  { value: 'ui_template', label: 'UI/Template' }
]
export const catLabel = (v) => CATEGORIES.find((c) => c.value === v)?.label ?? v

export const TOPICS = [
  { value: 'genel', label: 'General' },
  { value: 'yardim', label: 'Help' },
  { value: 'geri_bildirim', label: 'Feedback' },
  { value: 'vitrin', label: 'Showcase' }
]
export const topicLabel = (v) => TOPICS.find((t) => t.value === v)?.label ?? v

export const PRODUCT_CATS = [
  { value: 'theme', label: 'Theme' },
  { value: 'script', label: 'Script' },
  { value: 'ui_kit', label: 'UI Kit' },
  { value: 'tool_pack', label: 'Tool pack' }
]
export const prodLabel = (v) => PRODUCT_CATS.find((c) => c.value === v)?.label ?? v
export const LICENSES = { standard: 'Standard license', extended: 'Extended license', open: 'Open source' }
