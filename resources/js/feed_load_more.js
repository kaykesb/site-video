export default function feedLoadMore() {
  return {
    nextUrl: '',
    loading: false,
    loadError: '',
    loadNotice: '',
    activeFeed: '',
    requestController: null,

    init() {
      this.nextUrl = this.$root.dataset.nextPage
      this.activeFeed = this.$root.dataset.feed
    },

    destroy() {
      this.requestController?.abort()
    },

    async loadMore() {
      if (this.loading || !this.nextUrl) return
      this.loading = true
      this.loadError = ''
      this.loadNotice = ''
      this.requestController = new AbortController()
      try {
        const response = await fetch(this.nextUrl, {
          headers: { Accept: 'text/html' },
          credentials: 'same-origin',
          cache: 'no-store',
          signal: this.requestController.signal,
        })
        if (response.redirected && new URL(response.url).pathname !== '/inicio') {
          window.location.assign(response.url)
          return
        }
        if (!response.ok) throw new Error('feed request failed')
        const page = new DOMParser().parseFromString(await response.text(), 'text/html')
        const incoming = page.querySelector('[data-feed]')
        if (!incoming || incoming.dataset.feed !== this.activeFeed) {
          throw new Error('invalid feed page')
        }

        const grid = this.$refs.videoGrid
        const existingIds = new Set(
          Array.from(grid.querySelectorAll('[data-video-id]'), (card) => card.dataset.videoId)
        )
        const cards = Array.from(
          incoming.querySelectorAll('[data-feed-grid] > [data-video-id]')
        ).filter((card) => !existingIds.has(card.dataset.videoId))
        // Keep the current cards and their scroll position; append just the next batch.
        grid.append(...cards)
        this.nextUrl = incoming.dataset.nextPage || ''
        this.loadNotice = cards.length
          ? `${cards.length} ${cards.length === 1 ? 'vídeo adicionado.' : 'vídeos adicionados.'}`
          : 'Não há outros vídeos para mostrar.'
        if (!this.nextUrl) this.loadNotice += ' Todos os vídeos foram carregados.'
      } catch (error) {
        if (error.name !== 'AbortError') {
          this.loadError = 'Não foi possível carregar mais vídeos. Tente novamente.'
        }
      } finally {
        this.loading = false
      }
    },
  }
}
