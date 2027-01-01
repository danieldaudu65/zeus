import type { NextConfig } from 'next'

// "npm run build" makes the website as plain files in the "out" folder, ready for cPanel hosting.
// There, public/api/index.php passes /api calls on to the live server. The live server address is in that file.
//
// "npm run dev" uses the server on your own computer, so tests never touch real members.
// Set API_URL to use a different server.
const building = process.env.NODE_ENV === 'production'
const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '')

const config: NextConfig = {
  trailingSlash: true,
  turbopack: { root: __dirname },
  ...(building ? { output: 'export' } : {
    skipTrailingSlashRedirect: true,
    async rewrites() {
      return [{ source: '/api/:path*', destination: `${api}/:path*` }]
    },
  }),
}

export default config
