import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import { updateUserStatusValidator, updateUserRoleValidator } from '#validators/admin_user'

export default class UsersController {
  async index({ request, view, response }: HttpContext) {
    const rawQuery = request.input('q', '')
    const query = typeof rawQuery === 'string' ? rawQuery.trim().replace(/^@/, '') : ''
    const requestedRole = request.input('role', 'all')
    const role = ['admin', 'user'].includes(requestedRole) ? requestedRole : 'all'
    const requestedStatus = request.input('status', 'all')
    const status = ['active', 'suspended'].includes(requestedStatus) ? requestedStatus : 'all'
    const requestedSort = request.input('sort', 'created_at')
    const allowedSorts = ['full_name', 'videos_count', 'created_at']
    const sort = allowedSorts.includes(requestedSort) ? requestedSort : 'created_at'
    const direction = request.input('direction', 'desc') === 'asc' ? 'asc' : 'desc'
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 8)
        ? requestedPage
        : 1
    const usersQuery = User.query()
      .withCount('videos')
      .orderBy(sort, direction)
      .orderBy('id', direction)

    if (query) {
      usersQuery.where((builder) => {
        builder
          .whereILike('full_name', `%${query}%`)
          .orWhereILike('username', `%${query}%`)
          .orWhereILike('email', `%${query}%`)
      })
    }

    if (role === 'admin') {
      usersQuery.where('is_admin', true)
    } else if (role === 'user') {
      usersQuery.where('is_admin', false)
    }

    if (status !== 'all') usersQuery.where('is_suspended', status === 'suspended')

    const users = await usersQuery.paginate(page, 8)
    users.baseUrl('/admin/usuarios').queryString({ q: query, role, status, sort, direction })
    const lastPage = Math.max(1, users.lastPage)
    if (page > lastPage) return response.redirect(users.getUrl(lastPage), false)

    const [total, active] = await Promise.all([
      db.from('users').count('* as total').first(),
      db.from('users').where('is_suspended', false).count('* as total').first(),
    ])
    return view.render('pages/admin/users', {
      users,
      totalUsers: Number(total.total),
      activeUsers: Number(active.total),
      query,
      role,
      status,
      sort,
      direction,
    })
  }

  async show({ params, view }: HttpContext) {
    const user = await User.query()
      .where('id', params.id)
      .preload('videos', (query) => query.orderBy('created_at', 'desc').orderBy('id', 'desc'))
      .firstOrFail()
    const totalViews = user.videos.reduce((total, video) => total + video.viewsCount, 0)
    const [likes, followers, following] = await Promise.all([
      db
        .from('video_likes')
        .join('videos', 'videos.id', 'video_likes.video_id')
        .where('videos.user_id', user.id)
        .count('* as total')
        .first(),
      db.from('follows').where('following_id', user.id).count('* as total').first(),
      db.from('follows').where('follower_id', user.id).count('* as total').first(),
    ])
    return view.render('pages/admin/user_show', {
      user,
      totalViews,
      totalLikes: Number(likes.total),
      followersCount: Number(followers.total),
      followingCount: Number(following.total),
    })
  }

  async setRole({ params, auth, request, response, session }: HttpContext) {
    const actor = auth.getUserOrFail()
    const { role } = await request.validateUsing(updateUserRoleValidator)
    const result = await db.transaction(async (trx) => {
      const admin = await User.query({ client: trx }).where('id', actor.id).firstOrFail()
      if (!admin.isAdmin || admin.isSuspended) return 'forbidden'
      const user = await User.query({ client: trx }).where('id', params.id).firstOrFail()
      if (user.id === actor.id) return 'self'
      if (role === 'user' && user.isAdmin && !user.isSuspended) {
        const active = await User.query({ client: trx })
          .where('is_admin', true)
          .where('is_suspended', false)
          .count('* as total')
          .first()
        if (Number(active!.$extras.total) <= 1) return 'lastAdmin'
      }
      user.isAdmin = role === 'admin'
      await user.save()
      return 'updated'
    })
    if (result === 'forbidden') return response.forbidden('Acesso restrito')
    if (result === 'self') session.flash('error', 'Você não pode alterar o próprio papel.')
    else if (result === 'lastAdmin')
      session.flash('error', 'É necessário manter um administrador ativo.')
    else session.flash('success', 'Papel atualizado com sucesso.')
    return response.redirect().clearQs().toRoute('admin.users.show', { id: params.id })
  }

  async setStatus({ params, auth, request, response, session }: HttpContext) {
    const actor = auth.getUserOrFail()
    const { suspended } = await request.validateUsing(updateUserStatusValidator)
    const result = await db.transaction(async (trx) => {
      const currentAdmin = await User.query({ client: trx }).where('id', actor.id).firstOrFail()
      if (!currentAdmin.isAdmin || currentAdmin.isSuspended) return 'forbidden'
      const user = await User.query({ client: trx }).where('id', params.id).firstOrFail()
      if (user.id === actor.id) return 'self'
      if (suspended && user.isAdmin && !user.isSuspended) {
        const active = await User.query({ client: trx })
          .where('is_admin', true)
          .where('is_suspended', false)
          .count('* as total')
          .first()
        if (Number(active!.$extras.total) <= 1) return 'lastAdmin'
      }
      user.isSuspended = suspended
      await user.save()
      return 'updated'
    })
    if (result === 'forbidden') return response.forbidden('Acesso restrito')
    if (result === 'self') session.flash('error', 'Você não pode suspender a própria conta.')
    else if (result === 'lastAdmin')
      session.flash('error', 'É necessário manter um administrador ativo.')
    else
      session.flash(
        'success',
        suspended ? 'Conta suspensa com sucesso.' : 'Conta reativada com sucesso.'
      )
    return response.redirect().clearQs().toRoute('admin.users.show', { id: params.id })
  }
}
