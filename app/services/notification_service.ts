import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import User from '#models/user'
import Video from '#models/video'

type NotificationEvent = {
  type: 'follow' | 'like' | 'comment' | 'message'
  recipientId: number | null
  actorId: number
  followId?: number
  likeId?: number
  commentId?: number
  chatMessageId?: number
  videoId?: number
  conversationId?: number
}

export default class NotificationService {
  async create(event: NotificationEvent, trx: TransactionClientContract) {
    if (!event.recipientId || event.recipientId === event.actorId) return
    await trx.table('notifications').insert({
      recipient_id: event.recipientId,
      actor_id: event.actorId,
      event_type: event.type,
      follow_id: event.followId ?? null,
      like_id: event.likeId ?? null,
      comment_id: event.commentId ?? null,
      chat_message_id: event.chatMessageId ?? null,
      video_id: event.videoId ?? null,
      conversation_id: event.conversationId ?? null,
      created_at: new Date().toISOString(),
    })
  }

  async unreadCount(userId: number) {
    const row = await db
      .from('notifications')
      .where('recipient_id', userId)
      .whereNull('read_at')
      .count('* as total')
      .first()
    return Number(row.total)
  }

  async find(id: string | number, userId: number) {
    return db.from('notifications').where('id', id).where('recipient_id', userId).firstOrFail()
  }

  async list(user: User, page: number) {
    const notifications = await db
      .from('notifications')
      .where('recipient_id', user.id)
      .orderBy('id', 'desc')
      .paginate(page, 20)
    notifications.baseUrl('/notificacoes')
    const rows = notifications.all()
    const actors = rows.length
      ? await User.query().whereIn(
          'id',
          rows.map((row) => row.actor_id)
        )
      : []
    const videoIds = rows.map((row) => row.video_id).filter(Boolean)
    const videos = videoIds.length
      ? await Video.query()
          .whereIn('id', videoIds)
          .apply((scopes) => scopes.visibleTo(user))
      : []
    const messageIds = rows.map((row) => row.chat_message_id).filter(Boolean)
    const messages = messageIds.length
      ? await db.from('chat_messages').select('id', 'message_type').whereIn('id', messageIds)
      : []
    const people = new Map(actors.map((actor) => [actor.id, actor]))
    const accessibleVideos = new Map(videos.map((video) => [video.id, video]))
    const messageTypes = new Map(messages.map((message) => [message.id, message.message_type]))
    const items = rows.map((row) => {
      const actor = people.get(row.actor_id)
      const video = accessibleVideos.get(row.video_id)
      const text =
        row.event_type === 'follow'
          ? 'começou a seguir você.'
          : row.event_type === 'like'
            ? 'curtiu seu vídeo.'
            : row.event_type === 'comment'
              ? 'comentou no seu vídeo.'
              : messageTypes.get(row.chat_message_id) === 'video'
                ? 'compartilhou um vídeo com você.'
                : 'enviou uma mensagem.'
      return {
        id: row.id,
        type: row.event_type,
        actor: {
          name: actor?.fullName || actor?.username || 'Usuário',
          initials: actor?.initials || '?',
          avatarPath: actor?.avatarPath || null,
        },
        text,
        videoTitle: video?.title || '',
        available: !row.video_id || Boolean(video),
        createdAt: row.created_at,
        read: Boolean(row.read_at),
      }
    })
    return { notifications, items }
  }

  async destination(notification: Awaited<ReturnType<NotificationService['find']>>, user: User) {
    if (notification.event_type === 'follow') {
      const actor = await User.find(notification.actor_id)
      return actor ? `/usuarios/${actor.id}/perfil` : null
    }
    if (notification.event_type === 'message') {
      const conversation = await db
        .from('conversations')
        .where('id', notification.conversation_id)
        .where((query) => query.where('user_low_id', user.id).orWhere('user_high_id', user.id))
        .first()
      return conversation ? `/mensagens/${conversation.id}` : null
    }
    const video = await Video.find(notification.video_id)
    return video?.canView(user)
      ? `/videos/${video.id}${notification.event_type === 'comment' ? '#comments' : ''}`
      : null
  }
}
