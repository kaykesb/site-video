import vine, { SimpleMessagesProvider } from '@vinejs/vine'

export const sendMessageValidator = vine.create({
  body: vine.string().trim().minLength(1).maxLength(2000),
  clientMessageId: vine.string().uuid(),
})

sendMessageValidator.messagesProvider = new SimpleMessagesProvider({
  'body.required': 'Escreva uma mensagem antes de enviar.',
  'body.string': 'A mensagem deve ser um texto.',
  'body.minLength': 'Escreva uma mensagem antes de enviar.',
  'body.maxLength': 'A mensagem pode ter no máximo 2000 caracteres.',
  'clientMessageId.required': 'Atualize a página e tente enviar novamente.',
  'clientMessageId.uuid': 'Atualize a página e tente enviar novamente.',
})

export const messageCursorValidator = vine.create({
  after: vine.number().withoutDecimals().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  before: vine.number().withoutDecimals().min(1).max(Number.MAX_SAFE_INTEGER).optional(),
  from: vine.number().withoutDecimals().min(1).max(Number.MAX_SAFE_INTEGER).optional(),
})

export const readMessagesValidator = vine.create({
  lastMessageId: vine.number().withoutDecimals().min(1).max(Number.MAX_SAFE_INTEGER),
})

export const shareVideoValidator = vine.create({
  conversationId: vine.number().withoutDecimals().min(1).max(Number.MAX_SAFE_INTEGER),
  clientMessageId: vine.string().uuid(),
})

shareVideoValidator.messagesProvider = new SimpleMessagesProvider({
  'conversationId.required': 'Selecione uma conversa para enviar o vídeo.',
  'conversationId.number': 'Selecione uma conversa válida.',
  'conversationId.min': 'Selecione uma conversa válida.',
  'clientMessageId.required': 'Atualize a página e tente enviar novamente.',
  'clientMessageId.uuid': 'Atualize a página e tente enviar novamente.',
})
