import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('notifications', (table) => {
      table.increments('id')
      table
        .integer('recipient_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')
      table.integer('actor_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.enum('event_type', ['follow', 'like', 'comment', 'message']).notNullable()
      table
        .integer('follow_id')
        .unsigned()
        .nullable()
        .unique()
        .references('follows.id')
        .onDelete('CASCADE')
      table
        .integer('like_id')
        .unsigned()
        .nullable()
        .unique()
        .references('video_likes.id')
        .onDelete('CASCADE')
      table
        .integer('comment_id')
        .unsigned()
        .nullable()
        .unique()
        .references('video_comments.id')
        .onDelete('CASCADE')
      table
        .integer('chat_message_id')
        .unsigned()
        .nullable()
        .unique()
        .references('chat_messages.id')
        .onDelete('CASCADE')
      table.integer('video_id').unsigned().nullable().references('videos.id').onDelete('CASCADE')
      table
        .integer('conversation_id')
        .unsigned()
        .nullable()
        .references('conversations.id')
        .onDelete('CASCADE')
      table.timestamp('created_at').notNullable()
      table.timestamp('read_at').nullable()
      table.index(['recipient_id', 'id'])
      table.index(['recipient_id', 'read_at'])
      table.check('recipient_id <> actor_id')
    })
  }

  async down() {
    this.schema.dropTable('notifications')
  }
}
