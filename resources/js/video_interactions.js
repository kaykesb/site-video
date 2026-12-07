export default function videoInteractions() {
  return {
    liked: false,
    likesCount: 0,
    viewsCount: 0,
    viewRecorded: false,
    recordingView: false,
    viewError: '',
    commentsCount: 0,
    commentsEnabled: true,
    commentsOpen: false,
    liking: false,
    commenting: false,
    draft: '',
    comments: [],
    commentMenuId: null,
    editingId: null,
    editDraft: '',
    editError: '',
    changingComment: false,
    pendingDelete: null,
    deleteError: '',
    likeError: '',
    commentError: '',
    notice: '',

    init() {
      this.liked = this.$root.dataset.liked === 'true'
      this.likesCount = Number(this.$root.dataset.likesCount)
      this.viewsCount = Number(this.$root.dataset.viewsCount)
      this.viewRecorded = this.$root.dataset.viewRecorded === 'true'
      this.commentsCount = Number(this.$root.dataset.commentsCount)
      this.commentsEnabled = this.$root.dataset.commentsEnabled === 'true'
      this.comments = JSON.parse(this.$root.dataset.comments)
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
      this.commentMenuId = null
      this.commentsOpen = false
      this.$refs.commentsButton.focus({ preventScroll: true })
    },

    async send(form, method = 'POST', url = form.action, body = new FormData(form)) {
      const response = await fetch(url, {
        method,
        body,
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

    async registerView() {
      if (this.viewRecorded || this.recordingView) return
      this.recordingView = true
      this.viewError = ''
      try {
        const data = await this.send(this.$refs.viewForm)
        this.viewsCount = data.viewsCount
        this.viewRecorded = true
      } catch {
        this.viewError = 'Não foi possível atualizar as visualizações. Tente reproduzir novamente.'
      } finally {
        this.recordingView = false
      }
    },

    async addComment(form) {
      if (this.commenting || !this.commentsEnabled) return
      this.commentError = ''
      this.notice = ''
      if (!this.draft.trim()) {
        this.commentError = 'Escreva um comentário antes de enviar.'
        return
      }
      this.commenting = true
      try {
        const data = await this.send(form)
        this.comments.unshift(data.comment)
        this.commentsCount = this.comments.length
        this.draft = ''
        this.notice = 'Comentário publicado!'
      } catch (error) {
        this.commentError =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.commenting = false
      }
    },

    startEdit(comment, event) {
      if (this.changingComment) return
      this.editingId = comment.id
      this.editDraft = comment.body
      this.editError = ''
      const article = event.currentTarget.closest('article')
      this.$nextTick(() => article.querySelector('textarea').focus())
    },

    cancelEdit() {
      if (this.changingComment) return
      this.editingId = null
      this.editDraft = ''
      this.editError = ''
    },

    async saveComment(comment) {
      if (this.changingComment || this.editingId !== comment.id) return
      this.editError = ''
      if (!this.editDraft.trim()) {
        this.editError = 'Escreva um comentário antes de salvar.'
        return
      }
      this.changingComment = true
      try {
        const form = this.$refs.commentForm
        const body = new FormData(form)
        body.set('body', this.editDraft)
        const data = await this.send(form, 'PATCH', comment.actionUrl, body)
        const index = this.comments.findIndex((item) => item.id === comment.id)
        if (index !== -1) this.comments.splice(index, 1, data.comment)
        this.editingId = null
        this.editDraft = ''
        this.notice = 'Comentário atualizado!'
      } catch (error) {
        this.editError =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.changingComment = false
      }
    },

    confirmDelete(comment) {
      if (this.changingComment) return
      this.pendingDelete = comment
      this.deleteError = ''
      this.$refs.deleteCommentDialog.showModal()
    },

    async removeComment() {
      if (this.changingComment || !this.pendingDelete) return
      this.changingComment = true
      this.deleteError = ''
      const comment = this.pendingDelete
      try {
        const form = this.$refs.commentForm
        await this.send(form, 'DELETE', comment.actionUrl)
        this.comments = this.comments.filter((item) => item.id !== comment.id)
        this.commentsCount = this.comments.length
        if (this.editingId === comment.id) this.editingId = null
        this.$refs.deleteCommentDialog.close()
        this.pendingDelete = null
        this.notice = 'Comentário excluído!'
      } catch (error) {
        this.deleteError =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.changingComment = false
      }
    },
  }
}
