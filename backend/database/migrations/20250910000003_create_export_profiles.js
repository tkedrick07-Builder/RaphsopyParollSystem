/*
  Knex migration to create export_profiles table for per-tenant export mappings
*/

exports.up = async function up(knex) {
  const has = await knex.schema.hasTable('export_profiles');
  if (!has) {
    await knex.schema.createTable('export_profiles', (t) => {
      t.uuid('id').primary().notNullable().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('category', 32).notNullable(); // bank | statutory | gl
      t.string('format_key', 64).notNullable();
      t.string('delimiter', 8).notNullable().defaultTo('csv'); // csv | tab
      t.jsonb('columns').notNullable().defaultTo('[]'); // [{ header: 'NAME', source: 'employee.first_name' }, ...]
      t.jsonb('validation'); // { accountValidation: '^[0-9]{6,}$' }
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
      t.unique(['category', 'format_key']);
      t.index(['category']);
      t.index(['format_key']);
    });
  }
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('export_profiles');
};
