import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const updateProfileValidator = vine.withMetaData<{ userId: number }>().create({
  fullName: vine.string().trim().minLength(1),
  username: vine
    .string()
    .trim()
    .minLength(3)
    .maxLength(30)
    .unique({
      table: 'users',
      column: 'username',
      filter: (query, _value, field) => {
        query.whereNot('id', field.meta.userId)
      },
    }),
  bio: vine.string().trim().maxLength(500).nullable().optional(),
  avatar: vine.file({ size: '2mb', extnames: ['jpg', 'jpeg', 'png', 'webp'] }).optional(),
  removeAvatar: vine.boolean().optional(),
  email: vine
    .string()
    .trim()
    .email()
    .maxLength(254)
    .unique({
      table: 'users',
      column: 'email',
      filter: (query, _value, field) => {
        query.whereNot('id', field.meta.userId)
      },
    }),
  currentPassword: vine.string().nullable().optional(),
  password: vine.string().minLength(8).maxLength(32).nullable().optional(),
  passwordConfirmation: vine.string().sameAs('password').nullable().optional(),
})

updateProfileValidator.messagesProvider = new SimpleMessagesProvider({
  'fullName.required': 'Informe seu nome completo.',
  'fullName.string': 'Informe um nome completo válido.',
  'fullName.minLength': 'Informe seu nome completo.',
  'username.required': 'Informe seu nome de usuário.',
  'username.string': 'Informe um nome de usuário válido.',
  'username.minLength': 'O nome de usuário deve ter pelo menos {{ min }} caracteres.',
  'username.maxLength': 'O nome de usuário não pode ter mais de {{ max }} caracteres.',
  'username.database.unique': 'Este nome de usuário já está em uso.',
  'bio.string': 'Informe uma biografia em texto.',
  'bio.maxLength': 'A biografia não pode ter mais de {{ max }} caracteres.',
  'avatar.file.extname': 'Envie uma foto JPG, PNG ou WebP.',
  'avatar.file.size': 'A foto deve ter no máximo 2 MB.',
  'email.required': 'Informe seu e-mail.',
  'email.email': 'Informe um e-mail válido.',
  'email.maxLength': 'O e-mail pode ter no máximo 254 caracteres.',
  'email.database.unique': 'Este e-mail já está em uso.',
  'password.minLength': 'A nova senha deve ter pelo menos 8 caracteres.',
  'password.maxLength': 'A nova senha deve ter no máximo 32 caracteres.',
  'passwordConfirmation.sameAs': 'A confirmação da nova senha não confere.',
})

export const deleteProfileValidator = vine.create({
  deletePassword: vine.string(),
})

deleteProfileValidator.messagesProvider = new SimpleMessagesProvider({
  'deletePassword.required': 'Informe sua senha atual para excluir a conta.',
  'deletePassword.string': 'Informe sua senha atual para excluir a conta.',
})
