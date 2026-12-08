import type { HttpContext } from '@adonisjs/core/http'
import { deleteProfileValidator, updateProfileValidator } from '#validators/profile'
import ProfilePhotoService from '#services/profile_photo_service'
import db from '@adonisjs/lucid/services/db'
import Video from '#models/video'
import User from '#models/user'
import AccountRemovalService from '#services/account_removal_service'
import { ValidationError } from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'
import FollowService from '#services/follow_service'
import NotificationService from '#services/notification_service'
import { followValidator } from '#validators/follow'

export default class ProfilesController {
  constructor(
    private photos = new ProfilePhotoService(),
    private accountRemoval = new AccountRemovalService(),
    private follows = new FollowService()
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
      social: await this.follows.summary(user.id, user.id),
    })
  }

  async publicShow({ params, view, auth }: HttpContext) {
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
      social: await this.follows.summary(user.id, auth.getUserOrFail().id),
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

  async setFollow({ params, auth, request, response }: HttpContext) {
    const viewer = auth.getUserOrFail()
    const target = await User.findOrFail(params.id)
    if (target.id === viewer.id) {
      return response.unprocessableEntity({
        errors: [{ message: 'Você não pode seguir a si mesmo.' }],
      })
    }
    const { following } = await request.validateUsing(followValidator)
    if (following) {
      await db.transaction(async (trx) => {
        const [created] = await trx
          .knexQuery()
          .table('follows')
          .insert({ follower_id: viewer.id, following_id: target.id })
          .onConflict(['follower_id', 'following_id'])
          .ignore()
          .returning('id')
        if (created)
          await new NotificationService().create(
            { type: 'follow', recipientId: target.id, actorId: viewer.id, followId: created.id },
            trx
          )
      })
    } else {
      await db
        .from('follows')
        .where('follower_id', viewer.id)
        .where('following_id', target.id)
        .delete()
    }
    const [social, ownFollowing] = await Promise.all([
      this.follows.summary(target.id, viewer.id),
      db.from('follows').where('follower_id', viewer.id).count('* as total').first(),
    ])
    if (request.accepts(['html', 'json']) === 'json') {
      return response.ok({
        userId: target.id,
        viewerId: viewer.id,
        ...social,
        viewerFollowingCount: Number(ownFollowing.total),
      })
    }
    return response.redirect().clearQs().toRoute('profile.public', { id: target.id })
  }

  async followers(ctx: HttpContext) {
    return this.followList(ctx, 'followers')
  }

  async following(ctx: HttpContext) {
    return this.followList(ctx, 'following')
  }

  async removeFollower({ params, auth, request, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    if (Number(params.id) !== user.id) {
      return response.forbidden('Você só pode remover seguidores da sua própria conta.')
    }
    const follower = await User.findOrFail(params.followerId)
    const removed = await db
      .from('follows')
      .where('follower_id', follower.id)
      .where('following_id', user.id)
      .delete()
    session.flash('success', removed ? 'Seguidor removido.' : 'Essa pessoa já não segue você.')
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
        ? requestedPage
        : 1
    return response
      .redirect()
      .clearQs()
      .withQs({ page })
      .toRoute('profile.followers', { id: user.id })
  }

  private async followList(
    { params, auth, request, response, view }: HttpContext,
    kind: 'followers' | 'following'
  ) {
    const user = await User.findOrFail(params.id)
    const viewer = auth.getUserOrFail()
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
        ? requestedPage
        : 1
    const people = await User.query()
      .select('users.*')
      .select(
        db
          .from('follows')
          .select('id')
          .where('follower_id', viewer.id)
          .whereColumn('following_id', 'users.id')
          .limit(1)
          .as('viewer_follow_id')
      )
      .select(
        db
          .from('follows')
          .select('id')
          .where('following_id', viewer.id)
          .whereColumn('follower_id', 'users.id')
          .limit(1)
          .as('viewer_follower_id')
      )
      .join(
        'follows',
        'users.id',
        kind === 'followers' ? 'follows.follower_id' : 'follows.following_id'
      )
      .where(kind === 'followers' ? 'follows.following_id' : 'follows.follower_id', user.id)
      .orderBy('follows.created_at', 'desc')
      .orderBy('follows.id', 'desc')
      .paginate(page, 20)
    people.baseUrl(`/usuarios/${user.id}/${kind === 'followers' ? 'seguidores' : 'seguindo'}`)
    if (page > Math.max(1, people.lastPage))
      return response.redirect(people.getUrl(Math.max(1, people.lastPage)), false)
    return view.render('pages/follow_list', { user, people, kind })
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
