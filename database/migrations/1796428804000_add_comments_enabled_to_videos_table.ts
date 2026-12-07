import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('videos', (table) => {
      table.boolean('comments_enabled').notNullable().defaultTo(true)
    })
  }

  async down() {
    this.schema.alterTable('videos', (table) => table.dropColumn('comments_enabled'))
  }
}
