export default function videoUpload() {
  return {
    submitting: false,
    dragging: false,
    videoUrl: null,
    videoName: '',
    videoSize: '',
    duration: null,
    titleLength: 0,

    init() {
      this.titleLength = this.$refs.titleInput.value.length
    },

    selectVideo(file) {
      if (this.videoUrl) URL.revokeObjectURL(this.videoUrl)
      this.duration = null
      this.videoUrl = file ? URL.createObjectURL(file) : null
      this.videoName = file?.name || ''
      this.videoSize = file
        ? (file.size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'
        : ''
    },

    dropVideo(event) {
      this.dragging = false
      const file = event.dataTransfer.files[0]
      if (!file) return
      const transfer = new DataTransfer()
      transfer.items.add(file)
      this.$refs.videoFile.files = transfer.files
      this.selectVideo(file)
    },

    readDuration(event) {
      const value = event.target.duration
      this.duration = Number.isFinite(value) && value > 0 ? Math.max(1, Math.round(value)) : null
    },

    destroy() {
      if (this.videoUrl) URL.revokeObjectURL(this.videoUrl)
    },
  }
}
