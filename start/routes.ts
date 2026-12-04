import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.on('/').render('pages/home').as('home')

router
  .group(() => {
    router.get('cadastro', [controllers.NewAccount, 'create'])
    router.post('cadastro', [controllers.NewAccount, 'store'])

    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.on('/dashboard').render('pages/dashboard').as('dashboard')
    router.get('/buscar', [controllers.Videos, 'search']).as('search')
    router.get('/perfil', [controllers.Profiles, 'show']).as('profile')
    router.get('/perfil/editar', [controllers.Profiles, 'edit']).as('profile.edit')
    router.put('/perfil', [controllers.Profiles, 'update']).as('profile.update')
    router.post('logout', [controllers.Session, 'destroy'])

    router.get('/videos/enviar', [controllers.Videos, 'create'])
    router.post('/videos', [controllers.Videos, 'store'])

    router.get('/videos/:id', [controllers.Videos, 'show'])
    router.delete('/videos/:id', [controllers.Videos, 'destroy']).as('videos.destroy')

    router
      .get('admin/videos', [controllers.Videos, 'index'])
      .use(middleware.admin())
      .as('admin.videos.index')
    router
      .delete('admin/videos', [controllers.Videos, 'destroyMany'])
      .use(middleware.admin())
      .as('admin.videos.destroyMany')
    router
      .get('admin/usuarios', [controllers.Users, 'index'])
      .use(middleware.admin())
      .as('admin.users.index')
    router
      .on('admin/usuarios/:id')
      .render('pages/admin/user_show')
      .use(middleware.admin())
      .as('admin.users.show')
  })
  .use(middleware.auth())
