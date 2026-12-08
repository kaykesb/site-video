export default function followButton() {
  return {
    following: false,
    followsYou: false,
    busy: false,
    error: '',
    init() {
      this.following = this.$root.dataset.following === 'true'
      this.followsYou = this.$root.dataset.followsYou === 'true'
    },
    get label() {
      return this.following ? 'Seguindo' : this.followsYou ? 'Seguir de volta' : 'Seguir'
    },
    async submit() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      const body = new FormData(this.$root)
      body.set('following', this.following ? 'false' : 'true')
      try {
        const response = await fetch(this.$root.action, {
          method: 'POST',
          body,
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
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
            data.errors?.[0]?.message || 'Não foi possível atualizar. Tente novamente.'
          )
        this.following = data.isFollowing
        this.followsYou = data.followsYou
        this.$dispatch('follow-updated', data)
        if (this.$root.dataset.refresh === 'true') window.location.reload()
      } catch (error) {
        this.error =
          error instanceof TypeError ? 'Confira sua conexão e tente novamente.' : error.message
      } finally {
        this.busy = false
      }
    },
  }
}
