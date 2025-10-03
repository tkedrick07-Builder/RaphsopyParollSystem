/*
  Add human-friendly run_number field to payroll_runs table
  Format: PR-YYYY-NNN (e.g. PR-2024-001, PR-2024-002)
*/

exports.up = async function up(knex) {
  // Add run_number column if it doesn't exist
  const hasRunNumber = await knex.schema.hasColumn('payroll_runs', 'run_number');
  if (!hasRunNumber) {
    await knex.schema.alterTable('payroll_runs', (table) => {
      table.string('run_number', 20).nullable();
      table.index(['run_number']);
    });
  }

  // Generate run numbers for existing records that don't have them
  const runsWithoutNumbers = await knex('payroll_runs')
    .whereNull('run_number')
    .orderBy('created_at', 'asc');

  if (runsWithoutNumbers.length > 0) {
    console.log(`Generating run numbers for ${runsWithoutNumbers.length} existing payroll runs...`);
    
    // Group by year to generate sequential numbers per year
    const runsByYear = {};
    
    runsWithoutNumbers.forEach(run => {
      const year = run.period_year;
      if (!runsByYear[year]) {
        runsByYear[year] = [];
      }
      runsByYear[year].push(run);
    });

    // Generate sequential numbers for each year
    for (const [year, runs] of Object.entries(runsByYear)) {
      let counter = 1;
      
      for (const run of runs) {
        const runNumber = `PR-${year}-${String(counter).padStart(3, '0')}`;
        await knex('payroll_runs')
          .where({ id: run.id })
          .update({ run_number: runNumber });
        
        console.log(`Generated run number ${runNumber} for run ${run.id}`);
        counter++;
      }
    }
  }
};

exports.down = async function down(knex) {
  // Remove the run_number column
  const hasRunNumber = await knex.schema.hasColumn('payroll_runs', 'run_number');
  if (hasRunNumber) {
    await knex.schema.alterTable('payroll_runs', (table) => {
      table.dropColumn('run_number');
    });
  }
};
