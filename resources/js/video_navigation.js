export default function videoNavigation() {
  return {
    autoAdvance: true,
    nextUrl: '',
    previousUrl: '',
    navigating: false,
    navigationNotice: '',
    wheelDistance: 0,
    lastWheelAt: 0,
    lastNavigationAt: 0,
    requestController: null,
    transitionAnimations: [],
    browserElement: null,
    visitedUrls: [],
    visitedIndex: 0,

    init() {
      // Nested Alpine components have a different $root when calling these methods.
      this.browserElement = this.$root
      this.nextUrl = this.browserElement.dataset.nextVideo
      this.previousUrl = this.browserElement.dataset.previousVideo
      this.visitedUrls = [window.location.pathname]
      try {
        this.autoAdvance = localStorage.getItem('ruralstream.autoAdvance') !== 'false'
      } catch {
        // Navigation still works when browser storage is unavailable.
      }
      this.onWheel = (event) => this.handleWheel(event)
      this.onPopState = () => window.location.reload()
      this.browserElement.addEventListener('wheel', this.onWheel, { passive: false })
      window.addEventListener('popstate', this.onPopState)
    },

    destroy() {
      this.requestController?.abort()
      this.transitionAnimations.forEach((animation) => animation.cancel())
      this.browserElement.removeEventListener('wheel', this.onWheel)
      window.removeEventListener('popstate', this.onPopState)
    },

    toggleAutoAdvance() {
      this.autoAdvance = !this.autoAdvance
      try {
        localStorage.setItem('ruralstream.autoAdvance', String(this.autoAdvance))
      } catch {
        // Keep the preference for the current page even without storage.
      }
    },

    navigationBlocked() {
      const comments = this.browserElement.querySelector('.watch-comments')
      return Boolean(
        document.fullscreenElement ||
        this.browserElement.querySelector('dialog[open]') ||
        (comments && getComputedStyle(comments).display !== 'none')
      )
    },

    isInteractive(target) {
      return Boolean(
        target.closest(
          'input, textarea, select, button, a, [contenteditable], .watch-comments, dialog, .watch-player__controls'
        )
      )
    },

    handleWheel(event) {
      if (event.ctrlKey || this.isInteractive(event.target) || this.navigationBlocked()) return
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      event.preventDefault()
      const now = Date.now()
      const gap = now - this.lastWheelAt
      this.lastWheelAt = now
      if (this.navigating || now - this.lastNavigationAt < 900) return
      // Wait for the previous trackpad gesture to settle before another transition.
      if (this.wheelDistance === null) {
        if (gap < 180) return
        this.wheelDistance = 0
      }
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.browserElement.clientHeight : 1)
      if (gap > 180 || Math.sign(delta) !== Math.sign(this.wheelDistance)) this.wheelDistance = 0
      this.wheelDistance += delta
      if (Math.abs(this.wheelDistance) < 70) return
      this.wheelDistance = null
      this.navigate(delta > 0 ? 'next' : 'previous')
    },

    handleNavigationKey(event) {
      if (this.isInteractive(event.target) || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.repeat ||
        this.navigationBlocked()
      )
        return
      event.preventDefault()
      this.navigate(event.key === 'ArrowDown' ? 'next' : 'previous')
    },

    onVideoEnded() {
      if (this.autoAdvance && !this.navigationBlocked()) this.navigate('next')
    },

    rememberVideo(url, direction, incoming) {
      const adjacentIndex = this.visitedIndex + (direction === 'next' ? 1 : -1)
      if (this.visitedUrls[adjacentIndex] === url) {
        this.visitedIndex = adjacentIndex
      } else if (direction === 'next') {
        this.visitedUrls = this.visitedUrls.slice(0, this.visitedIndex + 1)
        this.visitedUrls.push(url)
        this.visitedIndex++
      } else {
        this.visitedUrls = [url, ...this.visitedUrls.slice(this.visitedIndex)]
        this.visitedIndex = 0
      }
      // A permitted private starting video must remain reachable when going back.
      this.nextUrl = this.visitedUrls[this.visitedIndex + 1] || incoming.dataset.nextVideo
      this.previousUrl = this.visitedUrls[this.visitedIndex - 1] || incoming.dataset.previousVideo
    },

    async transitionTo(section, direction) {
      const current = this.browserElement.querySelector('.watch-page')
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !current.animate) {
        current.replaceWith(section)
        return
      }

      // Keep the paused frame visible while both pages slide through the viewport.
      current.inert = true
      current.setAttribute('aria-hidden', 'true')
      current.style.position = 'absolute'
      current.style.inset = '0'
      current.style.width = '100%'
      current.after(section)
      const offset = direction === 'next' ? 100 : -100
      const options = { duration: 380, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'both' }
      const outgoing = current.animate(
        [{ transform: 'translateY(0)' }, { transform: `translateY(${-offset}%)` }],
        options
      )
      const incoming = section.animate(
        [{ transform: `translateY(${offset}%)` }, { transform: 'translateY(0)' }],
        options
      )
      this.transitionAnimations = [outgoing, incoming]
      try {
        await Promise.all(
          this.transitionAnimations.map((animation) => animation.finished.catch(() => {}))
        )
      } finally {
        current.remove()
        this.transitionAnimations.forEach((animation) => animation.cancel())
        this.transitionAnimations = []
      }
    },

    async navigate(direction) {
      if (this.navigating || this.navigationBlocked()) return
      const url = direction === 'next' ? this.nextUrl : this.previousUrl
      if (!url) {
        this.navigationNotice =
          direction === 'next'
            ? 'Você chegou ao último vídeo disponível.'
            : 'Você está no primeiro vídeo disponível.'
        return
      }
      this.navigating = true
      this.navigationNotice = 'Carregando vídeo...'
      this.requestController = new AbortController()
      try {
        const response = await fetch(url, {
          headers: { Accept: 'text/html' },
          credentials: 'same-origin',
          cache: 'no-store',
          signal: this.requestController.signal,
        })
        if (response.redirected) {
          window.location.assign(response.url)
          return
        }
        if (!response.ok) throw new Error('navigation failed')
        const page = new DOMParser().parseFromString(await response.text(), 'text/html')
        const incoming = page.querySelector('[data-video-browser]')
        const section = incoming?.querySelector('.watch-page')
        if (!section) throw new Error('invalid video page')
        const media = this.browserElement.querySelector('video')
        const volume = media.volume
        const muted = media.muted
        media.pause()
        const transition = this.transitionTo(section, direction)
        this.rememberVideo(url, direction, incoming)
        document.title = page.title
        window.history.pushState(null, '', url)
        this.navigationNotice = ''
        await this.$nextTick()
        const nextMedia = section.querySelector('video')
        nextMedia.volume = volume
        nextMedia.muted = muted
        // A browser may require another click to resume sound after navigation.
        nextMedia.play().catch(() => {})
        await transition
        this.lastNavigationAt = Date.now()
      } catch (error) {
        if (error.name !== 'AbortError') {
          this.navigationNotice = 'Não foi possível carregar o vídeo. Tente rolar novamente.'
        }
      } finally {
        this.navigating = false
      }
    },
  }
}
