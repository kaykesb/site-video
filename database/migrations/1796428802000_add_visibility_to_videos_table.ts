import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('videos', (table) => {
      table.string('visibility', 10).notNullable().defaultTo('public')
    })
  }

  async down() {
    this.schema.alterTable('videos', (table) => table.dropColumn('visibility'))
  }
}
