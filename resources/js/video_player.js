export default function videoPlayer() {
  return {
    ready: false,
    paused: true,
    currentTime: 0,
    duration: 0,
    volume: 1,
    muted: false,
    previousVolume: 1,
    fullscreen: false,
    canFullscreen: false,
    message: '',

    init() {
      this.syncMedia()
      this.canFullscreen = Boolean(document.fullscreenEnabled && this.$root.requestFullscreen)
      this.$refs.media.controls = false
      this.ready = true
    },

    syncMedia() {
      const video = this.$refs.media
      this.paused = video.paused
      this.currentTime = Number.isFinite(video.currentTime) ? video.currentTime : 0
      this.duration = Number.isFinite(video.duration) ? video.duration : 0
      this.volume = video.volume
      this.muted = video.muted
    },

    formatTime(seconds) {
      const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
      const minutes = Math.floor(total / 60)
      return `${minutes}:${String(total % 60).padStart(2, '0')}`
    },

    async togglePlayback() {
      const video = this.$refs.media
      this.message = ''
      if (!video.paused) {
        video.pause()
        return
      }
      try {
        await video.play()
      } catch (error) {
        if (error.name !== 'AbortError') {
          this.message = 'Não foi possível reproduzir o vídeo. Tente novamente.'
        }
      }
    },

    seek(value) {
      if (this.duration <= 0) return
      this.$refs.media.currentTime = Math.min(this.duration, Math.max(0, Number(value)))
      this.syncMedia()
    },

    setVolume(value) {
      const volume = Math.min(1, Math.max(0, Number(value)))
      this.$refs.media.volume = volume
      this.$refs.media.muted = volume === 0
      if (volume > 0) this.previousVolume = volume
      this.syncMedia()
    },

    toggleMute() {
      const video = this.$refs.media
      if (video.muted || video.volume === 0) {
        if (video.volume === 0) video.volume = this.previousVolume
        video.muted = false
      } else {
        video.muted = true
      }
      this.syncMedia()
    },

    async toggleFullscreen() {
      this.message = ''
      try {
        if (document.fullscreenElement === this.$root) {
          await document.exitFullscreen()
        } else {
          await this.$root.requestFullscreen()
        }
      } catch {
        this.message = 'Não foi possível ativar a tela cheia.'
      }
    },

    handleKey(event) {
      if (event.target !== this.$root && event.target !== this.$refs.media) return
      if (event.code === 'Space') {
        event.preventDefault()
        this.togglePlayback()
      }
    },
  }
}
