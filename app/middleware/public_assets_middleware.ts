import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import app from '@adonisjs/core/services/app'
import StaticMiddleware from '@adonisjs/static/static_middleware'
import { posix } from 'node:path'

export default class PublicAssetsMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    // Uploads must pass through the authenticated routes, including encoded URLs.
    let pathname: string
    try {
      pathname = decodeURIComponent(ctx.request.url().split('?')[0])
    } catch {
      return ctx.response.badRequest('Endereço inválido')
    }
    const segments = posix.normalize(pathname.replaceAll('\\', '/')).split('/')
    if (segments.some((segment) => segment.replace(/[ .]+$/, '').toLowerCase() === 'uploads')) {
      ctx.response.header('Cache-Control', 'private, no-store')
      return next()
    }
    const assets = await app.container.make(StaticMiddleware)
    return assets.handle(ctx, next)
  }
}
