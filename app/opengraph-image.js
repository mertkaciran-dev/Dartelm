import { ImageResponse } from 'next/og'

export const alt = 'DARTELM'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const runtime = 'edge'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          position: 'relative',
          background: 'linear-gradient(125deg, #101b32 0%, #233d65 55%, #c88924 150%)',
          color: '#ffffff',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <div style={{ position: 'absolute', right: 70, top: -150, width: 500, height: 500, borderRadius: 250, background: 'rgba(242, 183, 63, 0.16)' }} />
        <div style={{ position: 'absolute', left: 80, bottom: -240, width: 540, height: 540, borderRadius: 270, background: 'rgba(117, 177, 244, 0.18)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <div style={{ display: 'flex', width: 72, height: 72, borderRadius: 22, background: '#f2b73f', alignItems: 'center', justifyContent: 'center', color: '#101b32', fontSize: 44, fontWeight: 900 }}>D</div>
            <div style={{ fontSize: 92, fontWeight: 900, letterSpacing: '-4px' }}>DARTELM</div>
          </div>
          <div style={{ marginTop: 28, width: 140, height: 8, borderRadius: 8, background: '#f2b73f' }} />
        </div>
      </div>
    ),
    { ...size },
  )
}
