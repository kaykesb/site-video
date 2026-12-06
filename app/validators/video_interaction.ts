import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const setVideoLikeValidator = vine.create({
  liked: vine.boolean(),
})

export const createVideoCommentValidator = vine.create({
  body: vine.string().trim().minLength(1).maxLength(1000),
})

createVideoCommentValidator.messagesProvider = new SimpleMessagesProvider({
  'body.required': 'Escreva um comentário antes de enviar.',
  'body.string': 'O comentário deve ser um texto.',
  'body.minLength': 'Escreva um comentário antes de enviar.',
  'body.maxLength': 'O comentário pode ter no máximo 1000 caracteres.',
})
