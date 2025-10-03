/*
  Add human-friendly adjustment_number field to payroll_adjustments table
  Format: ADJ-YYYY-NNN (e.g. ADJ-2025-001, ADJ-2025-002)
*/

exports.up = async function up(knex) {
  // Add adjustment_number column if it doesn't exist
  const hasAdjustmentNumber = await knex.schema.hasColumn('payroll_adjustments', 'adjustment_number');
  if (!hasAdjustmentNumber) {
    await knex.schema.alterTable('payroll_adjustments', (table) => {
      table.string('adjustment_number', 20).nullable();
      table.index(['adjustment_number']);
    });
  }

  // Generate adjustment numbers for existing records that don't have them
  const adjustmentsWithoutNumbers = await knex('payroll_adjustments')
    .whereNull('adjustment_number')
    .orderBy('created_at', 'asc');

  if (adjustmentsWithoutNumbers.length > 0) {
    console.log(`Generating adjustment numbers for ${adjustmentsWithoutNumbers.length} existing adjustments...`);
    
    // Group by year to generate sequential numbers per year
    const adjustmentsByYear = {};
    
    adjustmentsWithoutNumbers.forEach(adj => {
      const year = adj.period_year;
      if (!adjustmentsByYear[year]) {
        adjustmentsByYear[year] = [];
      }
      adjustmentsByYear[year].push(adj);
    });

    // Generate sequential numbers for each year
    for (const [year, adjustments] of Object.entries(adjustmentsByYear)) {
      let counter = 1;
      
      for (const adj of adjustments) {
        const adjustmentNumber = `ADJ-${year}-${String(counter).padStart(3, '0')}`;
        await knex('payroll_adjustments')
          .where({ id: adj.id })
          .update({ adjustment_number: adjustmentNumber });
        
        console.log(`Generated adjustment number ${adjustmentNumber} for adjustment ${adj.id}`);
        counter++;
      }
    }
  }
};

exports.down = async function down(knex) {
  // Remove the adjustment_number column
  const hasAdjustmentNumber = await knex.schema.hasColumn('payroll_adjustments', 'adjustment_number');
  if (hasAdjustmentNumber) {
    await knex.schema.alterTable('payroll_adjustments', (table) => {
      table.dropColumn('adjustment_number');
    });
  }
};
