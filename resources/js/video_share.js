export default function videoShare() {
  return {
    link: '',
    canShareChat: false,
    conversations: [],
    nextPageUrl: '',
    loading: false,
    sendingId: null,
    sentTo: [],
    clientIds: {},
    notice: '',
    error: '',
    controller: null,

    init() {
      this.link = `${window.location.origin}/videos/${this.$root.dataset.videoId}`
      this.canShareChat = this.$root.dataset.canShareChat === 'true'
      this.controller = new AbortController()
    },
    destroy() {
      this.controller.abort()
    },
    open() {
      this.notice = ''
      this.error = ''
      this.sentTo = []
      this.clientIds = {}
      this.$refs.dialog.showModal()
      if (this.canShareChat) {
        this.conversations = []
        this.nextPageUrl = '/mensagens'
        this.loadConversations()
      }
    },
    async request(url, options = {}) {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        signal: this.controller.signal,
        ...options,
      })
      if (
        response.redirected ||
        !response.headers.get('content-type')?.includes('application/json')
      ) {
        throw new Error('Sua sessão pode ter expirado. Atualize a página e tente novamente.')
      }
      const data = await response.json()
      if (!response.ok)
        throw new Error(
          data.errors?.[0]?.message || 'Não foi possível compartilhar o vídeo. Tente novamente.'
        )
      return data
    },
    async copyLink() {
      try {
        await navigator.clipboard.writeText(this.link)
        this.notice = 'Link copiado!'
      } catch {
        this.notice = 'Não foi possível copiar automaticamente. Selecione e copie o link abaixo.'
        this.$refs.linkInput.focus()
        this.$refs.linkInput.select()
      }
    },
    async loadConversations() {
      if (this.loading || !this.nextPageUrl) return
      this.loading = true
      this.error = ''
      try {
        const data = await this.request(this.nextPageUrl)
        const items = new Map(this.conversations.map((item) => [item.id, item]))
        for (const item of data.conversations) items.set(item.id, item)
        this.conversations = Array.from(items.values())
        this.nextPageUrl = data.nextPageUrl
      } catch (error) {
        if (error.name !== 'AbortError')
          this.error =
            error instanceof TypeError
              ? 'Não foi possível carregar as conversas. Confira sua conexão e tente novamente.'
              : error.message
      } finally {
        this.loading = false
      }
    },
    async sendTo(id) {
      if (this.sendingId || this.sentTo.includes(id)) return
      this.sendingId = id
      this.notice = ''
      this.error = ''
      this.clientIds[id] ||= crypto.randomUUID()
      try {
        const body = new FormData(this.$root)
        body.set('conversationId', String(id))
        body.set('clientMessageId', this.clientIds[id])
        await this.request(this.$root.action, { method: 'POST', body })
        this.sentTo.push(id)
        this.notice = 'Vídeo enviado pelo chat!'
      } catch (error) {
        if (error.name !== 'AbortError')
          this.error =
            error instanceof TypeError
              ? 'Não foi possível enviar. Confira sua conexão e tente novamente.'
              : error.message
      } finally {
        this.sendingId = null
      }
    },
  }
}
