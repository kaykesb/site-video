async function notificationRequest(url, options = {}) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  })
  if (response.redirected || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Sua sessão pode ter expirado. Atualize a página para continuar.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error('Não foi possível atualizar as notificações. Tente novamente.')
  return data
}

export function notificationBadge() {
  return {
    count: 0,
    revision: 0,
    busy: false,
    timer: null,
    controller: null,
    init() {
      this.controller = new AbortController()
      this.refresh()
      this.timer = setInterval(() => {
        if (!document.hidden) this.refresh()
      }, 5000)
    },
    destroy() {
      clearInterval(this.timer)
      this.controller.abort()
    },
    updateCount(count) {
      this.revision++
      this.count = count
    },
    async refresh() {
      if (this.busy) return
      this.busy = true
      const revision = this.revision
      try {
        const data = await notificationRequest('/notificacoes/resumo', {
          signal: this.controller.signal,
        })
        if (revision === this.revision) this.count = data.unreadCount
      } catch {
        /* Retry on the next poll without interrupting the current page. */
      } finally {
        this.busy = false
      }
    },
  }
}

export function notificationPage() {
  return {
    items: [],
    unreadCount: 0,
    csrf: '',
    error: '',
    refreshing: false,
    updating: false,
    revision: 0,
    timer: null,
    controller: null,
    init() {
      this.items = JSON.parse(this.$root.dataset.items)
      this.unreadCount = Number(this.$root.dataset.unreadCount)
      this.csrf = new FormData(this.$refs.readAllForm).get('_csrf')
      this.controller = new AbortController()
      this.timer = setInterval(() => {
        if (!document.hidden) this.refresh()
      }, 5000)
    },
    destroy() {
      clearInterval(this.timer)
      this.controller.abort()
    },
    formatDate(value) {
      return new Date(value).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    },
    async refresh() {
      if (this.refreshing || this.updating) return
      this.refreshing = true
      const revision = this.revision
      try {
        const data = await notificationRequest(window.location.href, {
          signal: this.controller.signal,
        })
        if (revision !== this.revision) return
        this.items = data.items
        this.unreadCount = data.unreadCount
        this.error = ''
        this.$dispatch('notifications-updated', { unreadCount: this.unreadCount })
      } catch (error) {
        if (error.name !== 'AbortError')
          this.error =
            error instanceof TypeError
              ? 'Sem conexão. Tentaremos atualizar as notificações novamente.'
              : error.message
      } finally {
        this.refreshing = false
      }
    },
    async markRead(id = null) {
      if (this.updating) return
      this.updating = true
      this.error = ''
      this.revision++
      const body = new FormData()
      body.set('_csrf', this.csrf)
      try {
        const url = id ? `/notificacoes/${id}/lida` : this.$refs.readAllForm.action
        const data = await notificationRequest(url, {
          method: 'POST',
          body,
          signal: this.controller.signal,
        })
        for (const item of this.items) if (!id || item.id === id) item.read = true
        this.unreadCount = data.unreadCount
        this.$dispatch('notifications-updated', { unreadCount: this.unreadCount })
      } catch (error) {
        if (error.name !== 'AbortError')
          this.error =
            error instanceof TypeError
              ? 'Não foi possível marcar como lida. Confira sua conexão e tente novamente.'
              : error.message
      } finally {
        this.updating = false
      }
    },
  }
}
