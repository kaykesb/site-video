import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('chat_messages', (table) => {
      table.string('message_type').notNullable().defaultTo('text')
      table.integer('video_id').unsigned().nullable().references('videos.id').onDelete('SET NULL')
      table.index('video_id')
    })
  }

  async down() {
    this.schema.alterTable('chat_messages', (table) => {
      table.dropColumn('video_id')
      table.dropColumn('message_type')
    })
  }
}
