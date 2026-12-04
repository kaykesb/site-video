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
})
