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

export default class VideosController {
  constructor(private videoRemoval = new VideoRemovalService()) {}

  async create({ view }: HttpContext) {
    return view.render('pages/videos/create')
  }

  async store({ request, response, auth, session }: HttpContext) {
    const { title, description, video, thumbnail, duration } =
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
      videoPath: `/uploads/videos/${videoFileName}`,
      thumbnailPath: thumbnailFileName ? `/uploads/thumbnails/${thumbnailFileName}` : null,
    })

    session.flash('success', 'Vídeo publicado com sucesso!')

    return response.redirect().toRoute('inicio')
  }

  async show({ params, view, auth }: HttpContext) {
    const video = await Video.findOrFail(params.id)
    await video.load('author')

    video.viewsCount = (video.viewsCount ?? 0) + 1
    await video.save()

    const user = auth.getUserOrFail()
    const [like, likes, comments] = await Promise.all([
      db.from('video_likes').where('video_id', video.id).where('user_id', user.id).first(),
      db.from('video_likes').where('video_id', video.id).count('* as total').first(),
      video
        .related('comments')
        .query()
        .preload('author')
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc'),
    ])

    return view.render('pages/videos/show', {
      video,
      liked: Boolean(like),
      likesCount: Number(likes.total),
      comments,
    })
  }

  async setLike({ params, auth, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const video = await Video.findOrFail(params.id)
    const { liked } = await request.validateUsing(setVideoLikeValidator)

    if (liked) {
      await db
        .table('video_likes')
        .insert({ video_id: video.id, user_id: user.id })
        .onConflict(['video_id', 'user_id'])
        .ignore()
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
    const { body } = await request.validateUsing(createVideoCommentValidator)
    const comment = await video.related('comments').create({ userId: user.id, body })

    if (request.accepts(['html', 'json']) === 'json') {
      return response.created({
        comment: {
          id: comment.id,
          body: comment.body,
          createdAt: comment.createdAt.toISO(),
          author: { username: user.username, initials: user.initials },
        },
      })
    }
    session.flash('success', 'Comentário publicado!')
    return response.redirect(`/videos/${video.id}#comments`)
  }

  async search({ request, view }: HttpContext) {
    const query = request.input('q', '').trim().replace(/^@/, '')
    const sort = request.input('sort') === 'views' ? 'views' : 'recent'
    const videosQuery = Video.query()
      .preload('author')
      .orderBy(sort === 'views' ? 'views_count' : 'created_at', 'desc')

    if (query) {
      videosQuery.where((builder) => {
        builder.whereILike('title', `%${query}%`).orWhereHas('author', (authorQuery) => {
          authorQuery.whereILike('username', `%${query}%`)
        })
      })
    }

    const videos = await videosQuery

    return view.render('pages/search', { videos, query, sort })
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
    return response.redirect().toRoute(user.isAdmin ? 'admin.videos.index' : 'profile')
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
      return response.redirect().toRoute('admin.videos.index')
    }

    const videos = await Video.query().whereIn('id', ids).orderBy('id')
    if (videos.length !== ids.length) {
      session.flash('error', 'Um dos vídeos selecionados não existe mais. Atualize a seleção.')
      return response.redirect().toRoute('admin.videos.index')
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
    return response.redirect().toRoute('admin.videos.index')
  }

  async index({ request, view }: HttpContext) {
    const query = request.input('q', '').trim().replace(/^@/, '')

    const videosQuery = Video.query().preload('author').orderBy('created_at', 'desc')

    if (query) {
      videosQuery.where((builder) => {
        builder.whereILike('title', `%${query}%`).orWhereHas('author', (authorQuery) => {
          authorQuery.whereILike('username', `%${query}%`)
        })
      })
    }

    const videos = await videosQuery

    return view.render('pages/admin/videos', { videos, query })
  }
}
