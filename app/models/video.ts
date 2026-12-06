import { VideoSchema } from '#database/schema'
import User from '#models/user'
import VideoComment from '#models/video_comment'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'

export default class Video extends VideoSchema {
  @belongsTo(() => User, { foreignKey: 'userId' })
  declare author: BelongsTo<typeof User>

  @hasMany(() => VideoComment)
  declare comments: HasMany<typeof VideoComment>
}
