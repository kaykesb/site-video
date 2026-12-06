import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Video from '#models/video'
import { lstat, mkdir, mkdtemp, rename, rmdir, unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'

type StagedFile = { source: string; temporary: string }

export default class AccountRemovalService {
  constructor(
    private uploadsDirectory = app.publicPath('uploads'),
    private temporaryDirectory = app.tmpPath('account-removals')
  ) {}

  async remove(user: User) {
    await mkdir(this.temporaryDirectory, { recursive: true })
    const directory = await mkdtemp(join(this.temporaryDirectory, 'account-'))
    const staged: StagedFile[] = []
    const processed = new Set<string>()

    try {
      await db.transaction(async (trx) => {
        const account = await User.query({ client: trx }).where('id', user.id).firstOrFail()
        const videos = await Video.query({ client: trx }).where('user_id', user.id)
        const files = videos.flatMap((video) => [
          { path: video.videoPath, folder: 'videos', column: 'video_path' },
          { path: video.thumbnailPath, folder: 'thumbnails', column: 'thumbnail_path' },
        ])
        files.push({ path: account.avatarPath, folder: 'avatars', column: 'avatar_path' })

        for (const file of files) {
          if (!file.path) continue
          const prefix = `/uploads/${file.folder}/`
          const name = file.path.startsWith(prefix) ? file.path.slice(prefix.length) : ''
          if (!name || name === '.' || name === '..' || /[\\/:]/.test(name)) {
            throw new Error('Caminho de arquivo da conta inválido')
          }
          const source = resolve(this.uploadsDirectory, file.folder, name)
          if (processed.has(source)) continue
          processed.add(source)

          const shared =
            file.folder === 'avatars'
              ? await User.query({ client: trx })
                  .whereNot('id', user.id)
                  .where('avatar_path', file.path)
                  .first()
              : await Video.query({ client: trx })
                  .where(file.column, file.path)
                  .where((query) => query.whereNot('user_id', user.id).orWhereNull('user_id'))
                  .first()
          if (shared) continue

          let info
          try {
            info = await lstat(source)
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
            throw error
          }
          if (!info.isFile()) throw new Error('O caminho da conta não corresponde a um arquivo')
          const temporary = join(directory, `${file.folder}-${name}`)
          await rename(source, temporary)
          staged.push({ source, temporary })
        }

        // Foreign keys remove the account's videos, likes and comments together.
        await account.delete()
      })
    } catch (error) {
      const restored = await Promise.allSettled(
        staged.map((file) => rename(file.temporary, file.source))
      )
      const failed = restored.filter((result) => result.status === 'rejected')
      if (failed.length) {
        throw new AggregateError(
          [error, ...failed.map((result) => result.reason)],
          'Falha ao restaurar arquivos após tentativa de excluir a conta'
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
          'Falha ao limpar arquivo da conta excluída'
        )
      }
    }
    try {
      await rmdir(directory)
    } catch (error) {
      logger.warn({ err: error, path: directory }, 'Falha ao limpar pasta da conta excluída')
    }
  }
}
