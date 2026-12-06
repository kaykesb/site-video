import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'

export default class ProfilePhotoService {
  constructor(private directory = app.publicPath('uploads/avatars')) {}

  async store(photo: MultipartFile) {
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(photo.extname || '')) {
      throw new Error('Formato de foto inválido')
    }
    const name = `${randomUUID()}.${photo.extname}`
    const path = `/uploads/avatars/${name}`
    await mkdir(this.directory, { recursive: true })
    try {
      await photo.move(this.directory, { name })
      if (photo.hasErrors) throw new Error('Não foi possível salvar a foto')
      return path
    } catch (error) {
      await this.remove(path).catch((cleanupError) => {
        logger.warn({ err: cleanupError, path }, 'Falha ao limpar foto após erro de upload')
      })
      throw error
    }
  }

  async remove(path: string | null) {
    const name = path?.match(/^\/uploads\/avatars\/([\da-f-]{36}\.(?:jpg|jpeg|png|webp))$/i)?.[1]
    if (!name) return
    try {
      await unlink(join(this.directory, name))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
}
