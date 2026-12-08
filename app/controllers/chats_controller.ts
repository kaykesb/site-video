import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import Video from '#models/video'
import db from '@adonisjs/lucid/services/db'
import ChatService from '#services/chat_service'
import NotificationService from '#services/notification_service'
import {
  sendMessageValidator,
  messageCursorValidator,
  readMessagesValidator,
  shareVideoValidator,
} from '#validators/chat'

export default class ChatsController {
  constructor(private chats = new ChatService()) {}

  async start({ params, auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const person = await User.findOrFail(params.id)
    if (user.id === person.id)
      return response.unprocessableEntity('Você não pode iniciar uma conversa com você mesmo.')
    const conversation = await this.chats.start(user.id, person.id)
    return response.redirect().clearQs().toRoute('chat.show', { id: conversation.id })
  }

  async index({ auth, request, response, view }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const requested = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requested) &&
      requested > 0 &&
      requested <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
        ? requested
        : 1
    const { conversations, items } = await this.chats.inbox(auth.getUserOrFail().id, page)
    if (page > Math.max(1, conversations.lastPage))
      return response.redirect(conversations.getUrl(Math.max(1, conversations.lastPage)), false)
    if (request.accepts(['html', 'json']) === 'json') {
      return response.ok({
        conversations: items,
        nextPageUrl: conversations.hasMorePages ? conversations.getNextPageUrl() : '',
      })
    }
    return view.render('pages/chat/index', { conversations, items })
  }

  async show({ params, auth, response, view }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const userId = auth.getUserOrFail().id
    const conversation = await this.chats.conversation(params.id, userId)
    const person = await User.findOrFail(
      conversation.user_low_id === userId ? conversation.user_high_id : conversation.user_low_id
    )
    const batch = await this.chats.messages(conversation.id, userId)
    return view.render('pages/chat/show', { conversation, person, batch })
  }

  async messages({ params, auth, request, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const userId = auth.getUserOrFail().id
    const conversation = await this.chats.conversation(params.id, userId)
    const cursor = await request.validateUsing(messageCursorValidator)
    if (cursor.after !== undefined && cursor.before !== undefined)
      return response.badRequest({
        errors: [{ message: 'Use apenas um ponto de continuação por vez.' }],
      })
    return response.ok(await this.chats.messages(conversation.id, userId, cursor))
  }

  async send({ params, auth, request, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const userId = auth.getUserOrFail().id
    const conversation = await this.chats.conversation(params.id, userId)
    const { body, clientMessageId } = await request.validateUsing(sendMessageValidator)
    const message = await this.chats.storeMessage(conversation, userId, { body, clientMessageId })
    const [serializedMessage] = await this.chats.serializeMessages([message], userId)
    return response.ok({ message: serializedMessage })
  }

  async shareVideo({ params, auth, request, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound()
    if (video.visibility !== 'public') {
      return response.forbidden({
        errors: [{ message: 'Somente vídeos públicos podem ser enviados pelo chat.' }],
      })
    }
    const { conversationId, clientMessageId } = await request.validateUsing(shareVideoValidator)
    const conversation = await this.chats.conversation(conversationId, user.id)
    const message = await this.chats.storeMessage(conversation, user.id, {
      body: 'Vídeo compartilhado',
      clientMessageId,
      videoId: video.id,
    })
    if (message.message_type !== 'video' || message.video_id !== video.id) {
      return response.conflict({
        errors: [{ message: 'Reabra o compartilhamento e tente novamente.' }],
      })
    }
    const [serializedMessage] = await this.chats.serializeMessages([message], user.id)
    return response.ok({ message: serializedMessage })
  }

  async destroyMessage({ params, auth, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const userId = auth.getUserOrFail().id
    const conversation = await this.chats.conversation(params.id, userId)
    const message = await db
      .from('chat_messages')
      .where('conversation_id', conversation.id)
      .where('id', params.messageId)
      .firstOrFail()
    if (message.sender_id !== userId) {
      return response.forbidden({
        errors: [{ message: 'Você só pode excluir as mensagens que enviou.' }],
      })
    }
    await db.transaction(async (trx) => {
      const deletedAt = new Date().toISOString()
      // Retain the ID for history, polling cursors and retry protection, but erase the content.
      await trx
        .from('chat_messages')
        .where('id', message.id)
        .where('conversation_id', conversation.id)
        .where('sender_id', userId)
        .whereNull('deleted_at')
        .update({ body: '', video_id: null, deleted_at: deletedAt, read_at: deletedAt })
      await trx.from('notifications').where('chat_message_id', message.id).delete()
    })
    return response.ok({
      id: message.id,
      unreadNotifications: await new NotificationService().unreadCount(userId),
    })
  }

  async read({ params, auth, request, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const userId = auth.getUserOrFail().id
    const conversation = await this.chats.conversation(params.id, userId)
    const { lastMessageId } = await request.validateUsing(readMessagesValidator)
    await db
      .from('chat_messages')
      .where('conversation_id', conversation.id)
      .where('id', lastMessageId)
      .firstOrFail()
    await db.transaction(async (trx) => {
      const readAt = new Date().toISOString()
      await trx
        .from('chat_messages')
        .where('conversation_id', conversation.id)
        .where('id', '<=', lastMessageId)
        .whereNot('sender_id', userId)
        .whereNull('read_at')
        .update({ read_at: readAt })
      await trx
        .from('notifications')
        .where('recipient_id', userId)
        .where('conversation_id', conversation.id)
        .where('chat_message_id', '<=', lastMessageId)
        .whereNull('read_at')
        .update({ read_at: readAt })
    })
    return response.ok({
      read: true,
      unreadNotifications: await new NotificationService().unreadCount(userId),
    })
  }
}
