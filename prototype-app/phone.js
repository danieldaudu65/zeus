// Stands in for lib/install and lib/push: pretends the app is installed on a phone
import { phone } from './server.js'

export const isStandalone = () => true
export const platform = () => 'desktop'
export const useInstall = () => ({ ready: true, need: false, canPrompt: false, justInstalled: false, where: 'desktop' })
export const promptInstall = async () => {}

export const pushState = () => (phone.alerts ? 'on' : 'ask')
export const syncPush = async () => phone.alerts
export async function turnOnPush() { phone.alerts = true; return 'on' }
export const rightBrowser = () => ({ name: 'Safari', href: '#' })
export const inBrowser = () => false
export const continueInBrowser = () => {}
