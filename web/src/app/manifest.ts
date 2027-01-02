import type { MetadataRoute } from 'next'

// What phones use to install Zeus as an app
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/app', name: 'Zeus Ajor', short_name: 'Zeus Ajor', description: 'Pay your round, watch the circle and see your cash-out day.',
    start_url: '/app/?open=1', scope: '/', display: 'standalone', orientation: 'portrait', lang: 'en', background_color: '#04260f', theme_color: '#04260f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-full.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
