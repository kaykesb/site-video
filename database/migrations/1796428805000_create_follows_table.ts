import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('follows', (table) => {
      table.increments('id')
      table
        .integer('follower_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')
      table
        .integer('following_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.unique(['follower_id', 'following_id'])
      table.index('following_id')
      table.check('follower_id <> following_id')
    })
  }

  async down() {
    this.schema.dropTable('follows')
  }
}
