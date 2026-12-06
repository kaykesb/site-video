import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Authenticators } from '@adonisjs/auth/types'

/**
 * Auth middleware is used authenticate HTTP requests and deny
 * access to unauthenticated users.
 */
export default class AuthMiddleware {
  /**
   * The URL to redirect to, when authentication fails
   */
  redirectTo = '/entrar'

  async handle(
    ctx: HttpContext,
    next: NextFn,
    options: {
      guards?: (keyof Authenticators)[]
    } = {}
  ) {
    await ctx.auth.authenticateUsing(options.guards, { loginRoute: this.redirectTo })
    if (ctx.auth.user?.isSuspended) {
      await ctx.auth.use('web').logout()
      const message = 'Sua conta está suspensa. Entre em contato com a administração.'
      if (ctx.request.accepts(['html', 'json']) === 'json') {
        return ctx.response.forbidden({ errors: [{ message }] })
      }
      ctx.session.flash('error', message)
      return ctx.response.redirect(this.redirectTo, false)
    }
    return next()
  }
}
