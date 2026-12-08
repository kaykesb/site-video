import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import NotificationService from '#services/notification_service'

export default class NotificationsController {
  constructor(private notifications = new NotificationService()) {}

  async index({ auth, request, response, view }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const user = auth.getUserOrFail()
    const requested = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requested) &&
      requested > 0 &&
      requested <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
        ? requested
        : 1
    const { notifications, items } = await this.notifications.list(user, page)
    if (page > Math.max(1, notifications.lastPage))
      return response.redirect(notifications.getUrl(Math.max(1, notifications.lastPage)), false)
    const unreadCount = await this.notifications.unreadCount(user.id)
    if (request.accepts(['html', 'json']) === 'json') return response.ok({ items, unreadCount })
    return view.render('pages/notifications', { notifications, items, unreadCount })
  }

  async summary({ auth, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    return response.ok({
      unreadCount: await this.notifications.unreadCount(auth.getUserOrFail().id),
    })
  }

  async read({ params, auth, response }: HttpContext) {
    const userId = auth.getUserOrFail().id
    await this.notifications.find(params.id, userId)
    await db
      .from('notifications')
      .where('id', params.id)
      .where('recipient_id', userId)
      .whereNull('read_at')
      .update({ read_at: new Date().toISOString() })
    return response.ok({ unreadCount: await this.notifications.unreadCount(userId) })
  }

  async readAll({ auth, response }: HttpContext) {
    const userId = auth.getUserOrFail().id
    await db
      .from('notifications')
      .where('recipient_id', userId)
      .whereNull('read_at')
      .update({ read_at: new Date().toISOString() })
    return response.ok({ unreadCount: await this.notifications.unreadCount(userId) })
  }

  async open({ params, auth, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const notification = await this.notifications.find(params.id, user.id)
    const destination = await this.notifications.destination(notification, user)
    if (!destination) {
      session.flash('error', 'Este conteúdo não está mais disponível para você.')
      return response.redirect().clearQs().toRoute('notifications.index')
    }
    await db
      .from('notifications')
      .where('id', notification.id)
      .where('recipient_id', user.id)
      .whereNull('read_at')
      .update({ read_at: new Date().toISOString() })
    return response.redirect(destination, false)
  }
}
