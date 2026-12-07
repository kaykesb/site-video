import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('video_views', (table) => {
      table.increments('id')
      table.integer('video_id').unsigned().notNullable().references('videos.id').onDelete('CASCADE')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.unique(['video_id', 'user_id'])
      table.index('user_id')
    })
  }

  async down() {
    this.schema.dropTable('video_views')
  }
}
