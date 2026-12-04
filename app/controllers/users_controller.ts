import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'

export default class UsersController {
  async index({ request, view }: HttpContext) {
    const query = request.input('q', '').trim().replace(/^@/, '')
    const role = request.input('role', 'all')
    const requestedSort = request.input('sort', 'created_at')
    const allowedSorts = ['full_name', 'videos_count', 'created_at']
    const sort = allowedSorts.includes(requestedSort) ? requestedSort : 'created_at'
    const direction = request.input('direction', 'desc') === 'asc' ? 'asc' : 'desc'
    const usersQuery =  User.query()
      .withCount('videos')
      .orderBy(sort, direction)

    if(query) {
      usersQuery.where((builder) => {
        builder
          .whereILike('full_name',`%${query}%`)
          .orWhereILike('username', `%${query}%`)
          .orWhereILike('email', `%${query}%`)
      })
    }

    if(role === 'admin') {
      usersQuery.where('is_admin', true)
    } else if(role === 'user') {
      usersQuery.where('is_admin', false)
    }

    const users = await usersQuery
    const adminCount = users.filter((user) => user.isAdmin).length
  
    return view.render('pages/admin/users', { users, adminCount, query, role, sort, direction, })
  }
}