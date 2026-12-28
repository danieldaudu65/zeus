export const EARLY_INSTALL = "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__zeusInstall=e;dispatchEvent(new Event('zeus-install'))})"
