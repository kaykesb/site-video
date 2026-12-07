import { VideoSchema } from '#database/schema'
import User from '#models/user'
import VideoComment from '#models/video_comment'
import { belongsTo, hasMany, scope } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'

export default class Video extends VideoSchema {
  static visibleTo = scope((query, user: User) => {
    if (!user.isAdmin) {
      query.where((visible) =>
        visible.where('videos.visibility', 'public').orWhere('videos.user_id', user.id)
      )
    }
  })

  canView(user: User) {
    return this.visibility === 'public' || Boolean(user.isAdmin) || this.userId === user.id
  }
  @belongsTo(() => User, { foreignKey: 'userId' })
  declare author: BelongsTo<typeof User>

  @hasMany(() => VideoComment)
  declare comments: HasMany<typeof VideoComment>
}
