import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    <svg width="180" height="180" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <path d="M9 10h6.5c4.142 0 7.5 2.686 7.5 6s-3.358 6-7.5 6H9V10z" stroke="#FFFFFF" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M13 14.5h2.5c1.38 0 2.5.672 2.5 1.5s-1.12 1.5-2.5 1.5H13v-3z" fill="#E3A72F" />
      <circle cx="24" cy="8" r="2.2" fill="#E3A72F" />
    </svg>,
    size,
  )
}
