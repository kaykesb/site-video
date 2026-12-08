async function chatRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    ...options,
  })
  if (response.redirected || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Sua sessão pode ter expirado. Atualize a página para continuar.')
  }
  const data = await response.json()
  if (!response.ok)
    throw new Error(
      data.errors?.[0]?.message ||
        'Não foi possível acessar a conversa. Atualize a página e tente novamente.'
    )
  return data
}

export function chatInbox() {
  return {
    conversations: [],
    error: '',
    refreshing: false,
    timer: null,
    controller: null,
    init() {
      this.conversations = JSON.parse(this.$root.dataset.conversations)
      this.controller = new AbortController()
      this.timer = setInterval(() => {
        if (!document.hidden) this.refresh()
      }, 5000)
    },
    destroy() {
      clearInterval(this.timer)
      this.controller.abort()
    },
    async refresh() {
      if (this.refreshing) return
      this.refreshing = true
      try {
        const data = await chatRequest(window.location.href, { signal: this.controller.signal })
        this.conversations = data.conversations
        this.error = ''
      } catch (error) {
        if (error.name !== 'AbortError')
          this.error =
            error instanceof TypeError
              ? 'Sem conexão. Tentaremos atualizar as conversas novamente.'
              : error.message
      } finally {
        this.refreshing = false
      }
    },
    formatDate(value) {
      return value
        ? new Date(value).toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : ''
    },
  }
}

export function directChat() {
  return {
    messages: [],
    afterId: 0,
    hasOlder: false,
    draft: '',
    sending: false,
    refreshing: false,
    loadingOlder: false,
    newMessages: false,
    sendError: '',
    connectionError: '',
    historyError: '',
    deletedIds: [],
    messageMenuId: null,
    menuAbove: false,
    pendingDeletion: null,
    deletingMessage: false,
    deleteError: '',
    pendingText: '',
    clientMessageId: '',
    timer: null,
    controller: null,
    init() {
      const batch = JSON.parse(this.$root.dataset.batch)
      this.messages = batch.messages
      this.deletedIds = this.messages
        .filter((message) => message.deleted)
        .map((message) => message.id)
      this.afterId = batch.lastMessageId
      this.hasOlder = batch.hasOlder
      this.controller = new AbortController()
      this.$nextTick(() => {
        this.scrollToEnd()
        this.markRead()
      })
      this.timer = setInterval(() => {
        if (!document.hidden) this.refresh()
      }, 3000)
      this.onVisible = () => {
        if (!document.hidden) this.refresh()
      }
      document.addEventListener('visibilitychange', this.onVisible)
    },
    destroy() {
      clearInterval(this.timer)
      this.controller.abort()
      document.removeEventListener('visibilitychange', this.onVisible)
    },
    formatDate(value) {
      return new Date(value).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    },
    formatDuration(value) {
      const seconds = Math.max(0, Math.floor(Number(value) || 0))
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    },
    isNearBottom() {
      const list = this.$refs.messageList
      return list.scrollHeight - list.scrollTop - list.clientHeight < 96
    },
    scrollToEnd() {
      this.$refs.messageList.scrollTop = this.$refs.messageList.scrollHeight
      this.newMessages = false
    },
    mergeMessages(batch) {
      const all = new Map(this.messages.map((message) => [message.id, message]))
      const previousCount = all.size
      const deleted = new Set(this.deletedIds)
      for (const message of batch) {
        if (message.deleted) deleted.add(message.id)
        all.set(
          message.id,
          deleted.has(message.id)
            ? { ...message, deleted: true, body: '', sharedVideo: null }
            : message
        )
      }
      this.deletedIds = Array.from(deleted)
      this.messages = Array.from(all.values()).sort((a, b) => a.id - b.id)
      return all.size - previousCount
    },
    applyDeletedMessages(ids) {
      if (!ids.length) return
      const deleted = new Set([...this.deletedIds, ...ids])
      this.deletedIds = Array.from(deleted)
      this.messages = this.messages.map((message) =>
        deleted.has(message.id)
          ? { ...message, deleted: true, body: '', sharedVideo: null }
          : message
      )
      if (deleted.has(this.messageMenuId)) this.messageMenuId = null
      if (deleted.has(this.pendingDeletion) && !this.deletingMessage) {
        this.pendingDeletion = null
        this.$refs.deleteMessageDialog.close()
      }
    },
    toggleMessageMenu(message, event) {
      if (this.messageMenuId === message.id) {
        this.messageMenuId = null
        return
      }
      this.menuAbove =
        event.currentTarget.getBoundingClientRect().top -
          this.$refs.messageList.getBoundingClientRect().top >
        60
      this.messageMenuId = message.id
    },
    confirmDeleteMessage(message) {
      if (!message.mine || message.deleted || this.deletingMessage) return
      this.pendingDeletion = message.id
      this.messageMenuId = null
      this.deleteError = ''
      this.$refs.deleteMessageDialog.showModal()
    },
    async removeMessage() {
      if (this.deletingMessage || !this.pendingDeletion) return
      this.deletingMessage = true
      this.deleteError = ''
      try {
        const body = new FormData()
        body.set('_csrf', new FormData(this.$refs.sendForm).get('_csrf'))
        const data = await chatRequest(
          `${this.$root.dataset.messagesUrl}/${this.pendingDeletion}`,
          {
            method: 'DELETE',
            body,
            signal: this.controller.signal,
          }
        )
        this.applyDeletedMessages([data.id])
        this.$dispatch('notifications-updated', { unreadCount: data.unreadNotifications })
        this.$refs.deleteMessageDialog.close()
        this.pendingDeletion = null
      } catch (error) {
        if (error.name !== 'AbortError')
          this.deleteError =
            error instanceof TypeError
              ? 'Não foi possível excluir. Confira sua conexão e tente novamente.'
              : error.message
      } finally {
        this.deletingMessage = false
      }
    },
    async markRead() {
      if (!this.afterId || document.hidden) return
      const body = new FormData()
      body.set('_csrf', new FormData(this.$refs.sendForm).get('_csrf'))
      body.set('lastMessageId', String(this.afterId))
      try {
        const data = await chatRequest(this.$root.dataset.readUrl, {
          method: 'POST',
          body,
          signal: this.controller.signal,
        })
        this.$dispatch('notifications-updated', { unreadCount: data.unreadNotifications })
      } catch {
        // Retry on the next refresh without interrupting reading or writing.
      }
    },
    async refresh() {
      if (this.refreshing) return
      this.refreshing = true
      try {
        const atBottom = this.isNearBottom()
        const from = this.messages[0]?.id
        const data = await chatRequest(
          `${this.$root.dataset.messagesUrl}?after=${this.afterId}${from ? '&from=' + from : ''}`,
          {
            signal: this.controller.signal,
          }
        )
        const added = this.mergeMessages(data.messages)
        this.applyDeletedMessages(data.deletedIds || [])
        this.afterId = data.lastMessageId
        this.connectionError = ''
        await this.$nextTick()
        if (atBottom) this.scrollToEnd()
        else if (added) this.newMessages = true
        await this.markRead()
      } catch (error) {
        if (error.name !== 'AbortError')
          this.connectionError =
            error instanceof TypeError
              ? 'Sem conexão. Tentaremos atualizar as mensagens novamente.'
              : error.message
      } finally {
        this.refreshing = false
      }
    },
    async loadOlder() {
      if (this.loadingOlder || !this.hasOlder || !this.messages.length) return
      this.loadingOlder = true
      this.historyError = ''
      try {
        const list = this.$refs.messageList
        const height = list.scrollHeight,
          top = list.scrollTop
        const data = await chatRequest(
          `${this.$root.dataset.messagesUrl}?before=${this.messages[0].id}`,
          { signal: this.controller.signal }
        )
        this.mergeMessages(data.messages)
        this.hasOlder = data.hasOlder
        await this.$nextTick()
        list.scrollTop = top + list.scrollHeight - height
      } catch (error) {
        if (error.name !== 'AbortError')
          this.historyError = 'Não foi possível carregar as mensagens anteriores. Tente novamente.'
      } finally {
        this.loadingOlder = false
      }
    },
    async send() {
      if (this.sending) return
      this.sendError = ''
      const text = this.draft.trim()
      if (!text) {
        this.sendError = 'Escreva uma mensagem antes de enviar.'
        return
      }
      if (text !== this.pendingText || !this.clientMessageId) {
        this.pendingText = text
        this.clientMessageId = crypto.randomUUID()
      }
      this.sending = true
      try {
        const body = new FormData(this.$refs.sendForm)
        body.set('body', text)
        body.set('clientMessageId', this.clientMessageId)
        const data = await chatRequest(this.$refs.sendForm.action, {
          method: 'POST',
          body,
          signal: this.controller.signal,
        })
        this.mergeMessages([data.message])
        this.draft = ''
        this.clientMessageId = ''
        this.pendingText = ''
        await this.$nextTick()
        this.scrollToEnd()
        // Keep the polling cursor independent of sent IDs to avoid skipping replies.
        this.refresh()
      } catch (error) {
        if (error.name !== 'AbortError')
          this.sendError =
            error instanceof TypeError
              ? 'Não foi possível enviar. Confira sua conexão e tente novamente.'
              : error.message
      } finally {
        this.sending = false
      }
    },
  }
}
