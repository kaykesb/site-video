import type { HttpContext } from '@adonisjs/core/http'
import { deleteProfileValidator, updateProfileValidator } from '#validators/profile'
import ProfilePhotoService from '#services/profile_photo_service'
import db from '@adonisjs/lucid/services/db'
import Video from '#models/video'
import User from '#models/user'
import AccountRemovalService from '#services/account_removal_service'
import { ValidationError } from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'

export default class ProfilesController {
  constructor(
    private photos = new ProfilePhotoService(),
    private accountRemoval = new AccountRemovalService()
  ) {}

  async show({ auth, view, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const activeTab = request.input('aba') === 'curtidos' ? 'curtidos' : 'videos'

    const videos = await user.related('videos').query().orderBy('created_at', 'desc')

    const totalViews = videos.reduce((total, video) => total + video.viewsCount, 0)
    const likes = await db
      .from('video_likes')
      .join('videos', 'videos.id', 'video_likes.video_id')
      .where('videos.user_id', user.id)
      .count('* as total')
      .first()
    const totalLikes = Number(likes.total)
    const listedVideos =
      activeTab === 'curtidos'
        ? await Video.query()
            .select('videos.*')
            .apply((scopes) => scopes.visibleTo(user))
            .join('video_likes', 'video_likes.video_id', 'videos.id')
            .where('video_likes.user_id', user.id)
            .preload('author')
            .orderBy('video_likes.created_at', 'desc')
            .orderBy('video_likes.id', 'desc')
        : videos

    return view.render('pages/profile', {
      videos,
      totalViews,
      totalLikes,
      listedVideos,
      activeTab,
      profileUser: user,
      publicProfile: false,
    })
  }

  async publicShow({ params, view }: HttpContext) {
    const user = await User.findOrFail(params.id)
    const videos = await user
      .related('videos')
      .query()
      .where('visibility', 'public')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
    const likes = await db
      .from('video_likes')
      .join('videos', 'videos.id', 'video_likes.video_id')
      .where('videos.user_id', user.id)
      .where('videos.visibility', 'public')
      .count('* as total')
      .first()
    return view.render('pages/profile', {
      profileUser: user,
      publicProfile: true,
      videos,
      listedVideos: videos,
      activeTab: 'videos',
      totalViews: videos.reduce((total, video) => total + video.viewsCount, 0),
      totalLikes: Number(likes.total),
    })
  }

  async edit({ view }: HttpContext) {
    return view.render('pages/profile_edit')
  }

  async update({ auth, request, response, session, logger }: HttpContext) {
    const user = auth.getUserOrFail()
    let payload: Infer<typeof updateProfileValidator>
    try {
      payload = await request.validateUsing(updateProfileValidator, {
        meta: { userId: user.id },
      })
      const { email, password, passwordConfirmation, currentPassword } = payload
      if (password && passwordConfirmation !== password) {
        throw new ValidationError([
          {
            field: 'passwordConfirmation',
            rule: 'sameAs',
            message: 'A confirmação da nova senha não confere.',
          },
        ])
      }
      if (email !== user.email || password) {
        if (!currentPassword || !(await user.verifyPassword(currentPassword))) {
          throw new ValidationError([
            {
              field: 'currentPassword',
              rule: 'currentPassword',
              message: 'Informe sua senha atual corretamente para alterar o e-mail ou a senha.',
            },
          ])
        }
      }
    } catch (error) {
      if (!(error instanceof ValidationError) || request.accepts(['html', 'json']) === 'json') {
        throw error
      }
      session.flashValidationErrors(error, false)
      session.flashOnly(['fullName', 'username', 'bio', 'email', 'removeAvatar'])
      return response.redirect().clearQs().toRoute('profile.edit')
    }
    const { fullName, username, bio, avatar, removeAvatar, email, password } = payload

    const previousPhoto = user.avatarPath
    let photoPath: string | undefined
    try {
      if (avatar) photoPath = await this.photos.store(avatar)
      user.merge({ fullName, username, bio: bio || null, email })
      if (photoPath) user.avatarPath = photoPath
      else if (removeAvatar) user.avatarPath = null
      if (password) user.password = password
      await user.save()
    } catch (error) {
      if (photoPath) {
        await this.photos.remove(photoPath).catch((cleanupError) => {
          logger.warn(
            { err: cleanupError, path: photoPath },
            'Falha ao limpar foto não salva no perfil'
          )
        })
      }
      logger.error({ err: error, userId: user.id }, 'Falha ao atualizar perfil')
      session.flash('error', 'Não foi possível salvar o perfil. Tente novamente.')
      return response.redirect().clearQs().toRoute('profile.edit')
    }

    if ((photoPath || removeAvatar) && previousPhoto !== user.avatarPath) {
      await this.photos.remove(previousPhoto).catch((error) => {
        logger.warn({ err: error, path: previousPhoto }, 'Falha ao remover foto anterior do perfil')
      })
    }

    session.flash('success', 'Perfil atualizado com sucesso!')
    return response.redirect().clearQs().toRoute('profile')
  }

  async destroy({ auth, request, response, session, logger }: HttpContext) {
    const user = auth.getUserOrFail()
    let deletePassword: string
    try {
      const payload = await request.validateUsing(deleteProfileValidator)
      deletePassword = payload.deletePassword
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error
      session.flash('deleteAccountError', 'Informe sua senha atual para excluir a conta.')
      return response.redirect().clearQs().toRoute('profile.edit')
    }
    if (!(await user.verifyPassword(deletePassword))) {
      session.flash('deleteAccountError', 'A senha atual está incorreta.')
      return response.redirect().clearQs().toRoute('profile.edit')
    }
    try {
      await this.accountRemoval.remove(user)
    } catch (error) {
      logger.error({ err: error, userId: user.id }, 'Falha ao excluir conta')
      session.flash('deleteAccountError', 'Não foi possível excluir a conta. Tente novamente.')
      return response.redirect().clearQs().toRoute('profile.edit')
    }
    await auth.use('web').logout()
    session.clear()
    session.regenerate()
    session.flash('success', 'Sua conta foi excluída.')
    return response.redirect().clearQs().toRoute('home')
  }
}
