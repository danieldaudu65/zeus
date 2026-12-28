import type { MetadataRoute } from 'next'

// Lets members add Zeus to their Home Screen and open it like an app
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Zeus Ajor', short_name: 'Zeus Ajor', start_url: '/app', display: 'standalone', background_color: '#04260f', theme_color: '#04260f',
    icons: [{ src: '/icon.png', sizes: '1024x1024', type: 'image/png' }, { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
