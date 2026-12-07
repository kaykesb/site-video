import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.on('/').render('pages/home').as('home')

router
  .group(() => {
    router.get('cadastro', [controllers.NewAccount, 'create'])
    router.post('cadastro', [controllers.NewAccount, 'store'])

    router.get('entrar', [controllers.Session, 'create'])
    router.post('entrar', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.on('/inicio').render('pages/inicio').as('inicio')
    router.get('/buscar', [controllers.Videos, 'search']).as('search')
    router.get('/perfil', [controllers.Profiles, 'show']).as('profile')
    router.get('/usuarios/:id/perfil', [controllers.Profiles, 'publicShow']).as('profile.public')
    router.get('/perfil/editar', [controllers.Profiles, 'edit']).as('profile.edit')
    router.put('/perfil', [controllers.Profiles, 'update']).as('profile.update')
    router.delete('/perfil', [controllers.Profiles, 'destroy']).as('profile.destroy')
    router.post('logout', [controllers.Session, 'destroy'])

    router.get('/videos/enviar', [controllers.Videos, 'create'])
    router.get('/uploads/:folder/:filename', [controllers.Videos, 'media']).as('videos.media')
    router.post('/videos', [controllers.Videos, 'store'])

    router.get('/videos/:id', [controllers.Videos, 'show'])
    router.post('/videos/:id/views', [controllers.Videos, 'registerView']).as('videos.views')
    router.post('/videos/:id/likes', [controllers.Videos, 'setLike']).as('videos.likes')
    router.post('/videos/:id/comments', [controllers.Videos, 'comment']).as('videos.comments')
    router
      .patch('/videos/:id/comments/:commentId', [controllers.Videos, 'updateComment'])
      .as('videos.comments.update')
    router
      .delete('/videos/:id/comments/:commentId', [controllers.Videos, 'destroyComment'])
      .as('videos.comments.destroy')
    router.delete('/videos/:id', [controllers.Videos, 'destroy']).as('videos.destroy')
    router
      .patch('/videos/:id/visibilidade', [controllers.Videos, 'setOwnVisibility'])
      .as('videos.visibility')
    router
      .patch('/admin/videos/:id/visibilidade', [controllers.Videos, 'setVisibility'])
      .use(middleware.admin())
      .as('admin.videos.visibility')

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
      .get('admin/usuarios/:id', [controllers.Users, 'show'])
      .use(middleware.admin())
      .as('admin.users.show')
    router
      .patch('admin/usuarios/:id/status', [controllers.Users, 'setStatus'])
      .use(middleware.admin())
      .as('admin.users.status')
    router
      .patch('admin/usuarios/:id/role', [controllers.Users, 'setRole'])
      .use(middleware.admin())
      .as('admin.users.role')
  })
  .use(middleware.auth())
