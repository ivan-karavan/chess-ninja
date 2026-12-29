import { useEffect, useState } from 'react'

type Prompt = Event & { prompt: () => Promise<void> }
type Offline = 'local' | 'loading' | 'ready' | 'error' | 'insecure'

export function usePlatform() {
  const [prompt, setPrompt] = useState<Prompt>()
  const [installed, installedOnDevice] = useState(() => matchMedia('(display-mode: standalone)').matches
    || !!(navigator as Navigator & { standalone?: boolean }).standalone)
  const [offline, status] = useState<Offline>(import.meta.env.PROD ? 'loading' : 'local')
  const [update, available] = useState<ServiceWorker>()

  useEffect(() => {
    function install(event: Event) { event.preventDefault(); setPrompt(event as Prompt) }
    function installed() { setPrompt(undefined); installedOnDevice(true) }
    window.addEventListener('beforeinstallprompt', install)
    window.addEventListener('appinstalled', installed)
    if (import.meta.env.PROD) {
      if (!window.isSecureContext || !('serviceWorker' in navigator)) status('insecure')
      else navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
        if (reg.active) status('ready')
        if (reg.waiting) available(reg.waiting)
        function watch() {
          const worker = reg.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) available(worker)
            if (worker.state === 'redundant' && !reg.active) status('error')
          })
        }
        reg.addEventListener('updatefound', watch)
        watch()
        void navigator.serviceWorker.ready.then(() => status('ready'))
      }).catch(() => status('error'))
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', install)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])

  async function install() {
    try { await prompt?.prompt() } finally { setPrompt(undefined) }
  }
  function apply() {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    update?.postMessage('apply-update')
  }

  return { installed, offline, canInstall: !!prompt, install, update: !!update, apply }
}
