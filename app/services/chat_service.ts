import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Video from '#models/video'
import NotificationService from '#services/notification_service'

type MessageRow = {
  id: number
  body: string
  sender_id: number
  created_at: string
  message_type?: string
  video_id?: number | null
  deleted_at?: string | null
}

export default class ChatService {
  async conversation(id: number | string, userId: number) {
    return db
      .from('conversations')
      .where('id', id)
      .where((query) => query.where('user_low_id', userId).orWhere('user_high_id', userId))
      .firstOrFail()
  }

  async start(userId: number, otherId: number) {
    const [lowId, highId] = [userId, otherId].sort((a, b) => a - b)
    await db
      .table('conversations')
      .insert({ user_low_id: lowId, user_high_id: highId })
      .onConflict(['user_low_id', 'user_high_id'])
      .ignore()
    return db
      .from('conversations')
      .where('user_low_id', lowId)
      .where('user_high_id', highId)
      .firstOrFail()
  }

  async serializeMessages(rows: MessageRow[], userId: number) {
    const ids = rows
      .filter((row) => !row.deleted_at && row.message_type === 'video' && row.video_id)
      .map((row) => row.video_id!)
    const viewer = ids.length ? await User.findOrFail(userId) : null
    const accessible = viewer
      ? await Video.query()
          .whereIn('id', ids)
          .apply((scopes) => scopes.visibleTo(viewer))
      : []
    const videos = new Map(accessible.map((video) => [video.id, video]))
    return rows.map((row) => {
      const video = row.video_id ? videos.get(row.video_id) : null
      return {
        id: row.id,
        body: row.deleted_at ? '' : row.body,
        deleted: Boolean(row.deleted_at),
        mine: row.sender_id === userId,
        createdAt: row.created_at,
        sharedVideo:
          !row.deleted_at && row.message_type === 'video'
            ? video
              ? {
                  available: true,
                  title: video.title,
                  thumbnailPath: video.thumbnailPath,
                  url: `/videos/${video.id}`,
                  duration: video.duration,
                }
              : { available: false }
            : null,
      }
    })
  }

  async storeMessage(
    conversation: { id: number; user_low_id: number; user_high_id: number },
    senderId: number,
    payload: { body: string; clientMessageId: string; videoId?: number }
  ) {
    return db.transaction(async (trx) => {
      const [created] = await trx
        .knexQuery()
        .table('chat_messages')
        .insert({
          conversation_id: conversation.id,
          sender_id: senderId,
          client_id: payload.clientMessageId,
          body: payload.body,
          message_type: payload.videoId ? 'video' : 'text',
          video_id: payload.videoId ?? null,
          created_at: new Date().toISOString(),
        })
        .onConflict(['conversation_id', 'sender_id', 'client_id'])
        .ignore()
        .returning('id')
      if (created)
        await new NotificationService().create(
          {
            type: 'message',
            recipientId:
              conversation.user_low_id === senderId
                ? conversation.user_high_id
                : conversation.user_low_id,
            actorId: senderId,
            chatMessageId: created.id,
            conversationId: conversation.id,
          },
          trx
        )
      return trx
        .from('chat_messages')
        .where('conversation_id', conversation.id)
        .where('sender_id', senderId)
        .where('client_id', payload.clientMessageId)
        .firstOrFail()
    })
  }

  async messages(
    conversationId: number,
    userId: number,
    cursor: { after?: number; before?: number; from?: number } = {}
  ) {
    const query = db.from('chat_messages').where('conversation_id', conversationId)
    if (cursor.after !== undefined) query.where('id', '>', cursor.after)
    if (cursor.before !== undefined) query.where('id', '<', cursor.before)
    const forward = cursor.after !== undefined
    const rows: MessageRow[] = await query.orderBy('id', forward ? 'asc' : 'desc').limit(51)
    const more = rows.length > 50
    const batch = rows.slice(0, 50)
    if (!forward) batch.reverse()
    const deleted =
      forward && cursor.from !== undefined
        ? await db
            .from('chat_messages')
            .select('id')
            .where('conversation_id', conversationId)
            .where('id', '>=', cursor.from)
            .where('id', '<=', cursor.after!)
            .whereNotNull('deleted_at')
        : []
    return {
      messages: await this.serializeMessages(batch, userId),
      deletedIds: deleted.map((row) => Number(row.id)),
      hasOlder: !forward && more,
      hasNewer: forward && more,
      lastMessageId: batch.at(-1)?.id ?? cursor.after ?? 0,
    }
  }

  async inbox(userId: number, page: number) {
    const conversations = await db
      .from('conversations')
      .select('conversations.*')
      .select(
        db
          .from('chat_messages')
          .select('id')
          .whereColumn('conversation_id', 'conversations.id')
          .orderBy('id', 'desc')
          .limit(1)
          .as('last_message_id')
      )
      .select(
        db
          .from('chat_messages')
          .select(
            db.raw('CASE WHEN deleted_at IS NOT NULL THEN ? ELSE body END', ['Mensagem excluída'])
          )
          .whereColumn('conversation_id', 'conversations.id')
          .orderBy('id', 'desc')
          .limit(1)
          .as('last_message_body')
      )
      .select(
        db
          .from('chat_messages')
          .select('created_at')
          .whereColumn('conversation_id', 'conversations.id')
          .orderBy('id', 'desc')
          .limit(1)
          .as('last_message_at')
      )
      .select(
        db
          .from('chat_messages')
          .count('*')
          .whereColumn('conversation_id', 'conversations.id')
          .whereNot('sender_id', userId)
          .whereNull('read_at')
          .as('unread_count')
      )
      .where((query) => query.where('user_low_id', userId).orWhere('user_high_id', userId))
      .orderBy('last_message_id', 'desc')
      .orderBy('id', 'desc')
      .paginate(page, 20)
    conversations.baseUrl('/mensagens')
    const ids = conversations
      .all()
      .map((row) => (row.user_low_id === userId ? row.user_high_id : row.user_low_id))
    const users = ids.length ? await User.query().whereIn('id', ids) : []
    const people = new Map(users.map((user) => [user.id, user]))
    const items = conversations.all().map((row) => {
      const person = people.get(row.user_low_id === userId ? row.user_high_id : row.user_low_id)!
      return {
        id: row.id,
        person: {
          name: person.fullName,
          username: person.username,
          initials: person.initials,
          avatarPath: person.avatarPath,
        },
        lastMessage: row.last_message_body || 'Nenhuma mensagem ainda.',
        lastMessageAt: row.last_message_at || null,
        unreadCount: Number(row.unread_count),
      }
    })
    return { conversations, items }
  }
}
