import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import Video from '#models/video'
import { lstat, mkdir, mkdtemp, rename, rmdir, unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'

type StagedFile = { source: string; temporary: string }

export default class VideoRemovalService {
  constructor(
    private uploadsDirectory = app.publicPath('uploads'),
    private temporaryDirectory = app.tmpPath('video-removals')
  ) {}

  async remove(video: Video) {
    await mkdir(this.temporaryDirectory, { recursive: true })
    const directory = await mkdtemp(join(this.temporaryDirectory, 'video-'))
    const staged: StagedFile[] = []
    const files = [
      { path: video.videoPath, folder: 'videos', column: 'video_path' },
      { path: video.thumbnailPath, folder: 'thumbnails', column: 'thumbnail_path' },
    ]

    try {
      for (const file of files) {
        if (!file.path) continue

        const prefix = `/uploads/${file.folder}/`
        const filename = file.path.startsWith(prefix) ? file.path.slice(prefix.length) : ''
        if (!filename || filename === '.' || filename === '..' || /[\\/:]/.test(filename)) {
          throw new Error('Caminho de arquivo de vídeo inválido')
        }

        const shared = await Video.query()
          .whereNot('id', video.id)
          .where(file.column, file.path)
          .first()
        if (shared) continue

        const source = resolve(this.uploadsDirectory, file.folder, filename)
        let info
        try {
          info = await lstat(source)
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
          throw error
        }
        if (!info.isFile()) throw new Error('O caminho do vídeo não corresponde a um arquivo')

        const temporary = join(directory, `${file.folder}-${filename}`)
        await rename(source, temporary)
        staged.push({ source, temporary })
      }

      await video.delete()
    } catch (error) {
      const restored = await Promise.allSettled(
        staged.map((file) => rename(file.temporary, file.source))
      )
      const failed = restored.filter((result) => result.status === 'rejected')
      if (failed.length) {
        throw new AggregateError(
          [error, ...failed.map((result) => result.reason)],
          'Falha ao restaurar arquivos após tentativa de remoção do vídeo'
        )
      }
      await this.cleanUp(directory, [])
      throw error
    }

    await this.cleanUp(directory, staged)
  }

  private async cleanUp(directory: string, files: StagedFile[]) {
    for (const file of files) {
      try {
        await unlink(file.temporary)
      } catch (error) {
        logger.warn(
          { err: error, path: file.temporary },
          'Falha ao apagar arquivo temporário de vídeo'
        )
      }
    }
    try {
      await rmdir(directory)
    } catch (error) {
      logger.warn({ err: error, path: directory }, 'Falha ao limpar pasta temporária de vídeo')
    }
  }
}
