import type { NextConfig } from 'next'

const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '')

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
