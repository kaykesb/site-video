import type { HttpContext } from '@adonisjs/core/http'
import { updateProfileValidator } from '#validators/profile'

export default class ProfilesController {
  async show({ auth, view }: HttpContext) {
    const user = auth.getUserOrFail()

    const videos = await user.related('videos').query().orderBy('created_at', 'desc')

    const totalViews = videos.reduce((total, video) => total + video.viewsCount, 0)

    return view.render('pages/profile', { videos, totalViews })
  }

  async edit({ view }: HttpContext) {
    return view.render('pages/profile_edit')
  }

  async update({ auth, request, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const { fullName, username, bio } = await request.validateUsing(updateProfileValidator, {
      meta: { userId: user.id },
    })

    user.merge({ fullName, username, bio: bio || null })
    await user.save()

    session.flash('success', 'Perfil atualizado com sucesso!')
    return response.redirect().toRoute('profile')
  }
}
