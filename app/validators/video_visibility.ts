import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const updateVideoVisibilityValidator = vine.create({
  visibility: vine.enum(['public', 'private']),
})
updateVideoVisibilityValidator.messagesProvider = new SimpleMessagesProvider({
  'visibility.required': 'Informe a visibilidade do vídeo.',
  'visibility.enum': 'Escolha Público ou Privado.',
})
