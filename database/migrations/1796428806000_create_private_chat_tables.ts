import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('conversations', (table) => {
      table.increments('id')
      table
        .integer('user_low_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')
      table
        .integer('user_high_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.unique(['user_low_id', 'user_high_id'])
      table.index('user_high_id')
      table.check('user_low_id < user_high_id')
    })
    this.schema.createTable('chat_messages', (table) => {
      table.increments('id')
      table
        .integer('conversation_id')
        .unsigned()
        .notNullable()
        .references('conversations.id')
        .onDelete('CASCADE')
      table.integer('sender_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.string('client_id', 36).notNullable()
      table.text('body').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('read_at').nullable()
      table.unique(['conversation_id', 'sender_id', 'client_id'])
      table.index(['conversation_id', 'id'])
      table.index(['conversation_id', 'sender_id', 'read_at'])
    })
  }

  async down() {
    this.schema.dropTable('chat_messages')
    this.schema.dropTable('conversations')
  }
}
