import type { NextConfig } from 'next'

// The live website uses the live server. "npm run dev" uses the server on your own computer,
// so tests never touch real members. Set API_URL to use a different server.
const LIVE = 'https://zeus-api-706277261985.europe-west1.run.app'
const api = (process.env.API_URL || (process.env.NODE_ENV === 'production' ? LIVE : 'http://localhost:8080')).replace(/\/$/, '')

// Phones only ever talk to this website. It passes /api calls on to the Express server,
// so the sign-in cookie works on iPhones even when the two are hosted in different places.
const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/:path*` }]
  },
}

export default config
