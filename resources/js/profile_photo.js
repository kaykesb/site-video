export default function profilePhoto() {
  return {
    submitting: false,
    previewUrl: null,
    photoError: '',
    removeAvatar: false,
    hasPhoto: false,
    bio: '',
    email: '',
    initialEmail: '',
    newPassword: '',

    init() {
      this.hasPhoto = this.$el.dataset.hasPhoto === 'true'
      this.removeAvatar = this.$el.dataset.removeAvatar === 'true'
      this.bio = this.$refs.bio.value
      this.email = this.$refs.email.value
      this.initialEmail = this.$el.dataset.currentEmail
    },

    get changingCredentials() {
      return this.email !== this.initialEmail || this.newPassword.length > 0
    },

    selectPhoto(event) {
      const input = event.target
      const file = input.files[0]
      this.clearPreview()
      this.photoError = ''
      if (!file) return
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        this.photoError = 'Envie uma foto JPG, PNG ou WebP.'
      } else if (file.size > 2 * 1024 * 1024) {
        this.photoError = 'A foto deve ter no máximo 2 MB.'
      }
      if (this.photoError) {
        input.value = ''
        return
      }
      this.removeAvatar = false
      this.previewUrl = URL.createObjectURL(file)
    },

    removePhoto() {
      this.clearPreview()
      this.$refs.avatarInput.value = ''
      this.removeAvatar = true
      this.photoError = ''
    },

    clearPreview() {
      if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
      this.previewUrl = null
    },

    destroy() {
      this.clearPreview()
    },
  }
}
