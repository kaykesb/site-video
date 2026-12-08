import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const followValidator = vine.create({ following: vine.boolean() })
followValidator.messagesProvider = new SimpleMessagesProvider({
  'following.required': 'Informe se deseja seguir este usuário.',
  'following.boolean': 'Informe uma opção válida para seguir.',
})
