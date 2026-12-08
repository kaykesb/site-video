import Alpine from 'alpinejs'
import videoPlayer from './video_player.js'
import videoInteractions from './video_interactions.js'
import profilePhoto from './profile_photo.js'
import videoUpload from './video_upload.js'
import followButton from './follow_button.js'
import videoNavigation from './video_navigation.js'
import feedLoadMore from './feed_load_more.js'
import { chatInbox, directChat } from './chat.js'
import videoShare from './video_share.js'
import { notificationBadge, notificationPage } from './notifications.js'

Alpine.data('videoPlayer', videoPlayer)
Alpine.data('videoInteractions', videoInteractions)
Alpine.data('profilePhoto', profilePhoto)
Alpine.data('videoUpload', videoUpload)
Alpine.data('followButton', followButton)
Alpine.data('videoNavigation', videoNavigation)
Alpine.data('feedLoadMore', feedLoadMore)
Alpine.data('chatInbox', chatInbox)
Alpine.data('directChat', directChat)
Alpine.data('videoShare', videoShare)
Alpine.data('notificationBadge', notificationBadge)
Alpine.data('notificationPage', notificationPage)

Alpine.data('alert', function () {
  return {
    isVisible: false,
    dismiss() {
      this.isVisible = false
    },
    init() {
      setTimeout(() => {
        this.isVisible = true
      }, 80)
      setTimeout(() => {
        this.dismiss()
      }, 5000)
    },
  }
})

Alpine.data('themeToggle', function () {
  return {
    theme: 'light',
    init() {
      this.theme = this.$el.dataset.initialTheme || 'light'
    },
    toggle() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.theme = next
      document.documentElement.setAttribute('data-theme', next)
      document.cookie = `app_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    },
  }
})

Alpine.start()
