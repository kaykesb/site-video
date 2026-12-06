import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const updateUserRoleValidator = vine.create({ role: vine.enum(['admin', 'user']) })
updateUserRoleValidator.messagesProvider = new SimpleMessagesProvider({
  'role.required': 'Informe o papel da conta.',
  'role.enum': 'Escolha Administrador ou Usuário.',
})

export const updateUserStatusValidator = vine.create({ suspended: vine.boolean() })

updateUserStatusValidator.messagesProvider = new SimpleMessagesProvider({
  'suspended.required': 'Informe o novo status da conta.',
  'suspended.boolean': 'Informe um status válido.',
})
