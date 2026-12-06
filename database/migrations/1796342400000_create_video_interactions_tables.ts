import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('video_likes', (table) => {
      table.increments('id')
      table.integer('video_id').unsigned().notNullable().references('videos.id').onDelete('CASCADE')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.unique(['video_id', 'user_id'])
      table.index('user_id')
    })

    this.schema.createTable('video_comments', (table) => {
      table.increments('id')
      table.integer('video_id').unsigned().notNullable().references('videos.id').onDelete('CASCADE')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.text('body').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['video_id', 'created_at'])
      table.index('user_id')
    })
  }

  async down() {
    this.schema.dropTable('video_comments')
    this.schema.dropTable('video_likes')
  }
}
