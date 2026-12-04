import vine from '@vinejs/vine'

export const removeVideosValidator = vine.create({
  ids: vine.array(vine.number().withoutDecimals().min(1)).minLength(1).distinct(),
})
