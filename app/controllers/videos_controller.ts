import type { HttpContext } from '@adonisjs/core/http'
import { createVideoValidator } from '#validators/video'
import app from '@adonisjs/core/services/app'
import { randomUUID } from 'node:crypto'
import Video from '#models/video'
import VideoRemovalService from '#services/video_removal_service'
import { removeVideosValidator } from '#validators/video_removal'
import { ValidationError } from '@vinejs/vine'
import db from '@adonisjs/lucid/services/db'
import { createVideoCommentValidator, setVideoLikeValidator } from '#validators/video_interaction'
import { updateVideoVisibilityValidator } from '#validators/video_visibility'
import User from '#models/user'
import VideoComment from '#models/video_comment'
import StaticMiddleware from '@adonisjs/static/static_middleware'
import FollowService from '#services/follow_service'
import NotificationService from '#services/notification_service'

export default class VideosController {
  private commentData(comment: VideoComment, user: User) {
    return {
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt.toISO(),
      createdLabel: comment.createdAt.toRelative({ locale: 'pt-BR' }) || 'Agora',
      author: {
        username: comment.author.username,
        initials: comment.author.initials,
        avatarPath: comment.author.avatarPath,
      },
      canEdit: comment.userId === user.id,
      canDelete: comment.userId === user.id || Boolean(user.isAdmin),
      actionUrl: `/videos/${comment.videoId}/comments/${comment.id}`,
    }
  }
  constructor(
    private videoRemoval = new VideoRemovalService(),
    private mediaFiles = new StaticMiddleware(app.publicPath(), {
      enabled: true,
      acceptRanges: true,
      cacheControl: false,
      etag: false,
      lastModified: false,
      dotFiles: 'deny',
    })
  ) {}

  async create({ view }: HttpContext) {
    return view.render('pages/videos/create')
  }

  async media(ctx: HttpContext) {
    const { params, auth, response } = ctx
    const { folder, filename } = params
    response.header('Cache-Control', 'private, no-store')
    if (
      !['videos', 'thumbnails', 'avatars'].includes(folder) ||
      !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(filename)
    ) {
      return response.notFound()
    }
    const path = `/uploads/${folder}/${filename}`
    if (folder === 'avatars') {
      if (!(await User.query().where('avatar_path', path).first())) return response.notFound()
    } else {
      const column = folder === 'videos' ? 'video_path' : 'thumbnail_path'
      const video = await Video.query()
        .where(column, path)
        .apply((scopes) => scopes.visibleTo(auth.getUserOrFail()))
        .first()
      if (!video) return response.notFound()
    }
    return this.mediaFiles.handle(ctx, async () => {
      response.notFound()
    })
  }

  async setVisibility({ params, request, response, session }: HttpContext) {
    const { visibility } = await request.validateUsing(updateVideoVisibilityValidator)
    const video = await Video.findOrFail(params.id)
    video.visibility = visibility
    await video.save()
    session.flash('success', 'Visibilidade atualizada com sucesso.')
    return response.redirect().clearQs().toRoute('admin.videos.index')
  }

  async setOwnVisibility({ params, auth, request, response, session }: HttpContext) {
    const video = await Video.findOrFail(params.id)
    if (video.userId !== auth.getUserOrFail().id) {
      return response.forbidden('Você só pode alterar a visibilidade dos seus próprios vídeos.')
    }
    const { visibility } = await request.validateUsing(updateVideoVisibilityValidator)
    video.visibility = visibility
    await video.save()
    session.flash('success', 'Visibilidade atualizada com sucesso.')
    const redirect = response.redirect().clearQs()
    if (request.input('aba') === 'curtidos') redirect.withQs({ aba: 'curtidos' })
    return redirect.toRoute('profile')
  }

  async store({ request, response, auth, session }: HttpContext) {
    const { title, description, video, thumbnail, duration, visibility, commentsEnabled } =
      await request.validateUsing(createVideoValidator)
    const videoFileName = `${randomUUID()}.${video.extname}`
    await video.move(app.makePath('public/uploads/videos'), { name: videoFileName })

    let thumbnailFileName: string | null = null
    if (thumbnail) {
      thumbnailFileName = `${randomUUID()}.${thumbnail.extname}`
      await thumbnail.move(app.makePath('public/uploads/thumbnails'), { name: thumbnailFileName })
    }

    const user = auth.user!
    await user.related('videos').create({
      title,
      description,
      duration,
      visibility: visibility || 'public',
      commentsEnabled: commentsEnabled ?? true,
      videoPath: `/uploads/videos/${videoFileName}`,
      thumbnailPath: thumbnailFileName ? `/uploads/thumbnails/${thumbnailFileName}` : null,
    })

    session.flash('success', 'Vídeo publicado com sucesso!')

    return response.redirect().toRoute('inicio')
  }

  async show({ params, view, auth, response }: HttpContext) {
    response.header('Cache-Control', 'private, no-store')
    const video = await Video.findOrFail(params.id)
    if (!video.canView(auth.getUserOrFail())) return response.notFound('Vídeo não encontrado')
    await video.load('author')

    const user = auth.getUserOrFail()
    const [like, likes, comments, previousView, nextVideo, previousVideo] = await Promise.all([
      db.from('video_likes').where('video_id', video.id).where('user_id', user.id).first(),
      db.from('video_likes').where('video_id', video.id).count('* as total').first(),
      video
        .related('comments')
        .query()
        .preload('author')
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc'),
      db.from('video_views').where('video_id', video.id).where('user_id', user.id).first(),
      Video.query()
        .select('id')
        .where('visibility', 'public')
        .where('id', '<', video.id)
        .orderBy('id', 'desc')
        .first(),
      Video.query()
        .select('id')
        .where('visibility', 'public')
        .where('id', '>', video.id)
        .orderBy('id', 'asc')
        .first(),
    ])

    return view.render('pages/videos/show', {
      video,
      nextVideoUrl: nextVideo ? `/videos/${nextVideo.id}` : '',
      previousVideoUrl: previousVideo ? `/videos/${previousVideo.id}` : '',
      viewRecorded: Boolean(previousView),
      liked: Boolean(like),
      likesCount: Number(likes.total),
      comments,
      commentData: comments.map((comment) => this.commentData(comment, user)),
      authorSocial: video.author
        ? await new FollowService().summary(video.author.id, user.id)
        : null,
    })
  }

  async registerView({ params, auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound()

    const viewsCount = await db.transaction(async (trx) => {
      // Use Knex directly: Lucid's SQLite adapter omits RETURNING.
      const inserted = await trx
        .knexQuery()
        .table('video_views')
        .insert({ video_id: video.id, user_id: user.id })
        .onConflict(['video_id', 'user_id'])
        .ignore()
        .returning('id')
      if (inserted.length) {
        await trx.from('videos').where('id', video.id).increment('views_count', 1)
      }
      const current = await trx
        .from('videos')
        .where('id', video.id)
        .select('views_count')
        .firstOrFail()
      return Number(current.views_count)
    })
    return response.ok({ viewsCount })
  }

  async setLike({ params, auth, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound('Vídeo não encontrado')
    const { liked } = await request.validateUsing(setVideoLikeValidator)

    if (liked) {
      await db.transaction(async (trx) => {
        const [created] = await trx
          .knexQuery()
          .table('video_likes')
          .insert({ video_id: video.id, user_id: user.id })
          .onConflict(['video_id', 'user_id'])
          .ignore()
          .returning('id')
        if (created)
          await new NotificationService().create(
            {
              type: 'like',
              recipientId: video.userId,
              actorId: user.id,
              likeId: created.id,
              videoId: video.id,
            },
            trx
          )
      })
    } else {
      await db.from('video_likes').where('video_id', video.id).where('user_id', user.id).delete()
    }

    const likes = await db
      .from('video_likes')
      .where('video_id', video.id)
      .count('* as total')
      .first()
    if (request.accepts(['html', 'json']) === 'json') {
      return response.ok({ liked, likesCount: Number(likes.total) })
    }
    return response.redirect(`/videos/${video.id}`)
  }

  async comment({ params, auth, request, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound('Vídeo não encontrado')
    if (!video.commentsEnabled) {
      if (request.accepts(['html', 'json']) === 'json') {
        return response.forbidden({
          errors: [{ message: 'Os comentários estão desativados neste vídeo.' }],
        })
      }
      session.flash('error', 'Os comentários estão desativados neste vídeo.')
      return response.redirect(`/videos/${video.id}#comments`)
    }
    const { body } = await request.validateUsing(createVideoCommentValidator)
    const comment = await db.transaction(async (trx) => {
      const created = await VideoComment.create(
        { videoId: video.id, userId: user.id, body },
        { client: trx }
      )
      await new NotificationService().create(
        {
          type: 'comment',
          recipientId: video.userId,
          actorId: user.id,
          commentId: created.id,
          videoId: video.id,
        },
        trx
      )
      return created
    })
    await comment.load('author')

    if (request.accepts(['html', 'json']) === 'json') {
      return response.created({
        comment: this.commentData(comment, user),
      })
    }
    session.flash('success', 'Comentário publicado!')
    return response.redirect(`/videos/${video.id}#comments`)
  }

  async updateComment({ params, auth, request, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound()
    const comment = await VideoComment.query()
      .where('video_id', video.id)
      .where('id', params.commentId)
      .firstOrFail()
    if (comment.userId !== user.id) {
      return response.forbidden({
        errors: [{ message: 'Você só pode editar seus próprios comentários.' }],
      })
    }
    const { body } = await request.validateUsing(createVideoCommentValidator)
    comment.body = body
    await comment.save()
    await comment.load('author')
    if (request.accepts(['html', 'json']) === 'json') {
      return response.ok({ comment: this.commentData(comment, user) })
    }
    session.flash('success', 'Comentário atualizado!')
    return response.redirect(`/videos/${video.id}#comments`)
  }

  async destroyComment({ params, auth, request, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    if (!video.canView(user)) return response.notFound()
    const comment = await VideoComment.query()
      .where('video_id', video.id)
      .where('id', params.commentId)
      .firstOrFail()
    if (comment.userId !== user.id && !user.isAdmin) {
      return response.forbidden({
        errors: [{ message: 'Você não tem permissão para excluir este comentário.' }],
      })
    }
    await comment.delete()
    if (request.accepts(['html', 'json']) === 'json') return response.ok({ id: comment.id })
    session.flash('success', 'Comentário excluído!')
    return response.redirect(`/videos/${video.id}#comments`)
  }

  async search({ request, view, auth, response }: HttpContext) {
    const rawQuery = request.input('q', '')
    const query = typeof rawQuery === 'string' ? rawQuery.trim().replace(/^@/, '') : ''
    const requestedSort = request.input('sort')
    const sort = ['views', 'likes'].includes(requestedSort) ? requestedSort : 'recent'
    const searchType = request.input('tipo') === 'pessoas' ? 'pessoas' : 'videos'
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 10)
        ? requestedPage
        : 1
    if (searchType === 'pessoas') {
      const peopleQuery = User.query()
        .select('users.*')
        .select(
          db
            .from('follows')
            .select('id')
            .where('follower_id', auth.getUserOrFail().id)
            .whereColumn('following_id', 'users.id')
            .limit(1)
            .as('viewer_follow_id')
        )
        .select(
          db
            .from('follows')
            .select('id')
            .where('following_id', auth.getUserOrFail().id)
            .whereColumn('follower_id', 'users.id')
            .limit(1)
            .as('viewer_follower_id')
        )
        .orderBy('full_name', 'asc')
        .orderBy('username', 'asc')
        .orderBy('users.id', 'asc')
      if (query) {
        peopleQuery.where((builder) => {
          builder.whereILike('full_name', `%${query}%`).orWhereILike('username', `%${query}%`)
        })
      }
      const people = await peopleQuery.paginate(page, 10)
      people.baseUrl('/buscar').queryString({ q: query, sort, tipo: searchType })
      if (page > Math.max(1, people.lastPage))
        return response.redirect(people.getUrl(Math.max(1, people.lastPage)), false)
      return view.render('pages/search', { people, query, sort, searchType })
    }
    const videosQuery = Video.query()
      .apply((scopes) => scopes.visibleTo(auth.getUserOrFail()))
      .preload('author')
      .orderBy(
        sort === 'likes' ? 'likes_count' : sort === 'views' ? 'views_count' : 'created_at',
        'desc'
      )
      .orderBy('id', 'desc')

    if (sort === 'likes') {
      videosQuery
        .select('videos.*')
        .select(
          db
            .from('video_likes')
            .count('*')
            .whereColumn('video_likes.video_id', 'videos.id')
            .as('likes_count')
        )
    }

    if (query) {
      videosQuery.where((builder) => {
        builder.whereILike('title', `%${query}%`).orWhereHas('author', (authorQuery) => {
          authorQuery.whereILike('username', `%${query}%`)
        })
      })
    }

    const videos = await videosQuery.paginate(page, 10)
    videos.baseUrl('/buscar').queryString({ q: query, sort, tipo: searchType })
    const lastPage = Math.max(1, videos.lastPage)
    if (page > lastPage) return response.redirect(videos.getUrl(lastPage), false)

    return view.render('pages/search', { videos, query, sort, searchType })
  }

  async feed({ request, auth, view, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const activeFeed = request.input('aba') === 'seguindo' ? 'seguindo' : 'todos'
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 12)
        ? requestedPage
        : 1
    const query = Video.query()
      .where('visibility', 'public')
      .preload('author')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
    if (activeFeed === 'seguindo') {
      query.whereIn(
        'user_id',
        db.from('follows').where('follower_id', user.id).select('following_id')
      )
    }
    const videos = await query.paginate(page, 12)
    videos.baseUrl('/inicio').queryString({ aba: activeFeed })
    if (page > Math.max(1, videos.lastPage))
      return response.redirect(videos.getUrl(Math.max(1, videos.lastPage)), false)
    return view.render('pages/inicio', { videos, activeFeed })
  }

  async destroy({ params, auth, request, response, session, logger }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)

    const returnToUser = user.isAdmin && request.input('returnTo') === 'user' && video.userId

    if (video.userId !== user.id && !user.isAdmin) {
      return response.forbidden('Você não tem permissão para remover este vídeo.')
    }

    try {
      await this.videoRemoval.remove(video)
    } catch (error) {
      logger.error({ err: error, videoId: video.id }, 'Falha ao remover vídeo')
      session.flash('error', 'Não foi possível remover o vídeo. Tente novamente.')
      if (returnToUser)
        return response.redirect().clearQs().toRoute('admin.users.show', { id: video.userId! })
      return response.redirect(`/videos/${video.id}`)
    }

    session.flash('success', 'Vídeo removido com sucesso!')
    if (returnToUser)
      return response.redirect().clearQs().toRoute('admin.users.show', { id: video.userId! })
    return response
      .redirect()
      .clearQs()
      .toRoute(user.isAdmin ? 'admin.videos.index' : 'profile')
  }

  async destroyMany({ auth, request, response, session, logger }: HttpContext) {
    if (!auth.getUserOrFail().isAdmin) {
      return response.forbidden('Acesso restrito')
    }

    let ids: number[]
    try {
      const payload = await request.validateUsing(removeVideosValidator)
      ids = payload.ids
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error
      session.flash('error', 'Selecione pelo menos um vídeo válido, sem repetir a seleção.')
      return response.redirect().clearQs().toRoute('admin.videos.index')
    }

    const videos = await Video.query().whereIn('id', ids).orderBy('id')
    if (videos.length !== ids.length) {
      session.flash('error', 'Um dos vídeos selecionados não existe mais. Atualize a seleção.')
      return response.redirect().clearQs().toRoute('admin.videos.index')
    }

    let removed = 0
    for (const video of videos) {
      try {
        await this.videoRemoval.remove(video)
        removed++
      } catch (error) {
        logger.error({ err: error, videoId: video.id }, 'Falha ao remover vídeo selecionado')
      }
    }

    if (removed > 0) {
      session.flash(
        'success',
        removed === 1 ? '1 vídeo removido com sucesso!' : `${removed} vídeos removidos com sucesso!`
      )
    }
    if (removed < videos.length) {
      session.flash(
        'error',
        `Não foi possível remover ${videos.length - removed} vídeo(s). Tente novamente.`
      )
    }
    return response.redirect().clearQs().toRoute('admin.videos.index')
  }

  async index({ request, view, response }: HttpContext) {
    const rawQuery = request.input('q', '')
    const query = typeof rawQuery === 'string' ? rawQuery.trim().replace(/^@/, '') : ''
    const requestedSort = request.input('sort', 'created_at')
    const sort = ['views_count', 'likes_count', 'created_at'].includes(requestedSort)
      ? requestedSort
      : 'created_at'
    const direction = request.input('direction') === 'asc' ? 'asc' : 'desc'
    const requestedVisibility = request.input('visibility', 'all')
    const visibility = ['public', 'private'].includes(requestedVisibility)
      ? requestedVisibility
      : 'all'
    const requestedPage = Number(request.input('page', 1))
    const page =
      Number.isSafeInteger(requestedPage) &&
      requestedPage > 0 &&
      requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 8)
        ? requestedPage
        : 1
    const videosQuery = Video.query()
      .select('videos.*')
      .select(
        db
          .from('video_likes')
          .count('*')
          .whereColumn('video_likes.video_id', 'videos.id')
          .as('likes_count')
      )
      .preload('author')
      .orderBy(sort, direction)
      .orderBy('videos.id', direction)

    if (query) {
      videosQuery.where((builder) => {
        builder.whereILike('title', `%${query}%`).orWhereHas('author', (authorQuery) => {
          authorQuery.whereILike('username', `%${query}%`)
        })
      })
    }

    if (visibility !== 'all') videosQuery.where('visibility', visibility)
    const videos = await videosQuery.paginate(page, 8)
    videos.baseUrl('/admin/videos').queryString({ q: query, sort, direction, visibility })
    const lastPage = Math.max(1, videos.lastPage)
    if (page > lastPage) return response.redirect(videos.getUrl(lastPage), false)
    const totals = await db.from('videos').count('* as total').sum('views_count as views').first()
    return view.render('pages/admin/videos', {
      videos,
      query,
      sort,
      direction,
      totalVideos: Number(totals.total),
      totalViews: Number(totals.views || 0),
      visibility,
    })
  }
}
