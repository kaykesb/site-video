export default function videoInteractions() {
  return {
    liked: false,
    likesCount: 0,
    commentsCount: 0,
    commentsOpen: false,
    liking: false,
    commenting: false,
    draft: '',
    newComments: [],
    likeError: '',
    commentError: '',
    notice: '',

    init() {
      this.liked = this.$root.dataset.liked === 'true'
      this.likesCount = Number(this.$root.dataset.likesCount)
      this.commentsCount = Number(this.$root.dataset.commentsCount)
      this.draft = this.$refs.commentBody.value
      this.commentsOpen = Boolean(this.draft) || window.location.hash === '#comments'
    },

    formatCount(value) {
      return value.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
    },

    toggleComments() {
      if (this.commentsOpen) {
        this.closeComments()
        return
      }
      this.commentsOpen = true
      this.$nextTick(() => this.$refs.commentBody.focus({ preventScroll: true }))
    },

    closeComments() {
      this.commentsOpen = false
      this.$refs.commentsButton.focus({ preventScroll: true })
    },

    async send(form) {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      })
      if (
        response.redirected ||
        !response.headers.get('content-type')?.includes('application/json')
      ) {
        throw new Error('Sua sessão pode ter expirado. Atualize a página e tente novamente.')
      }
      const data = await response.json()
      if (!response.ok) {
        throw new Error(
          data.errors?.[0]?.message || 'Não foi possível concluir a ação. Tente novamente.'
        )
      }
      return data
    },

    async setLike(form) {
      if (this.liking) return
      this.liking = true
      this.likeError = ''
      try {
        const data = await this.send(form)
        this.liked = data.liked
        this.likesCount = data.likesCount
      } catch (error) {
        this.likeError =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.liking = false
      }
    },

    async addComment(form) {
      if (this.commenting) return
      this.commentError = ''
      this.notice = ''
      if (!this.draft.trim()) {
        this.commentError = 'Escreva um comentário antes de enviar.'
        return
      }
      this.commenting = true
      try {
        const data = await this.send(form)
        this.newComments.unshift(data.comment)
        this.commentsCount++
        this.draft = ''
        this.notice = 'Comentário publicado!'
      } catch (error) {
        this.commentError =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.commenting = false
      }
    },
  }
}
