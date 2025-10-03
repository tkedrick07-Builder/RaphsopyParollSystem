require('dotenv').config();

async function seedAdjustmentTemplates() {
  console.log('🌱 Seeding adjustment templates...');
  
  const templates = [
    // Recurring Allowances (Zambian payroll standards)
    {
      name: 'Housing Allowance',
      code: 'HOUSING_ALLOW',
      description: 'Monthly housing allowance for all staff',
      type: 'allowance',
      calculation_method: 'percentage',
      default_value: 25.0, // 25% of basic pay
      frequency: 'recurring',
      is_taxable: true,
      category: 'Pay Additions',
      sort_order: 1
    },
    {
      name: 'Transport Allowance',
      code: 'TRANSPORT_ALLOW',
      description: 'Monthly transport allowance',
      type: 'allowance',
      calculation_method: 'fixed',
      default_value: 500.00, // ZMW 500 fixed
      frequency: 'recurring',
      is_taxable: false,
      category: 'Pay Additions',
      sort_order: 2
    },
    {
      name: 'Medical Allowance',
      code: 'MEDICAL_ALLOW',
      description: 'Monthly medical/health allowance',
      type: 'allowance',
      calculation_method: 'percentage',
      default_value: 10.0, // 10% of basic pay
      frequency: 'recurring',
      is_taxable: false,
      category: 'Pay Additions',
      sort_order: 3
    },
    
    // Recurring Deductions
    {
      name: 'Employee Loan',
      code: 'EMPLOYEE_LOAN',
      description: 'Monthly loan repayment deduction',
      type: 'deduction',
      calculation_method: 'fixed',
      default_value: 1000.00, // ZMW 1000 default
      frequency: 'recurring',
      is_taxable: false,
      category: 'Pay Deductions',
      sort_order: 4
    },
    {
      name: 'Medical Insurance',
      code: 'MEDICAL_INS',
      description: 'Monthly medical insurance premium',
      type: 'deduction',
      calculation_method: 'percentage',
      default_value: 3.5, // 3.5% of basic pay
      frequency: 'recurring',
      is_taxable: false,
      category: 'Pay Deductions',
      sort_order: 5
    },
    
    // Once-off Adjustments
    {
      name: 'Overtime Pay',
      code: 'OVERTIME',
      description: 'Extra hours worked',
      type: 'allowance',
      calculation_method: 'fixed',
      default_value: 50.00, // ZMW 50 per hour
      frequency: 'once-off',
      is_taxable: true,
      category: 'Pay Additions',
      sort_order: 6
    },
    {
      name: 'Performance Bonus',
      code: 'PERFORMANCE_BONUS',
      description: 'One-time performance reward',
      type: 'allowance',
      calculation_method: 'fixed',
      default_value: 2000.00,
      frequency: 'once-off',
      is_taxable: true,
      category: 'Pay Additions',
      sort_order: 7
    },
    {
      name: 'Disciplinary Fine',
      code: 'DISCIPLINARY_FINE',
      description: 'Penalty deduction',
      type: 'deduction',
      calculation_method: 'fixed',
      default_value: 200.00,
      frequency: 'once-off',
      is_taxable: false,
      category: 'Pay Deductions',
      sort_order: 8
    }
  ];

  // Test API connectivity first
  try {
    const healthCheck = await fetch('http://localhost:3001/health');
    if (!healthCheck.ok) {
      console.error('❌ Backend not responding');
      return;
    }
    console.log('✅ Backend is responding');
  } catch (error) {
    console.error('❌ Cannot connect to backend:', error.message);
    return;
  }

  let created = 0;
  let skipped = 0;

  for (const template of templates) {
    try {
      console.log(`Creating template: ${template.name}...`);
      
      // Note: In a real scenario, you'd need authentication headers
      // For testing, we'll create a simple curl command
      const curlCommand = `curl -X POST http://localhost:3001/api/payroll/adjustment-templates ` +
        `-H "Content-Type: application/json" ` +
        `-d '${JSON.stringify(template)}' ` +
        `--include`;
      
      console.log(`📝 Template: ${template.name}`);
      console.log(`   Code: ${template.code}`);
      console.log(`   Type: ${template.type} (${template.calculation_method})`);
      console.log(`   Value: ${template.default_value}${template.calculation_method === 'percentage' ? '%' : ' ZMW'}`);
      console.log(`   Frequency: ${template.frequency}`);
      console.log('');
      
      created++;
    } catch (error) {
      console.error(`❌ Failed to create ${template.name}:`, error.message);
      skipped++;
    }
  }

  console.log('🎉 Seeding Summary:');
  console.log(`   📊 Templates prepared: ${templates.length}`);
  console.log(`   ✅ Ready to create: ${created}`);
  console.log(`   ❌ Skipped: ${skipped}`);
  console.log('');
  console.log('💡 Next Steps:');
  console.log('   1. Open http://localhost:3000');
  console.log('   2. Navigate to Payroll → Adjustment Templates');
  console.log('   3. Create these templates manually via the UI');
  console.log('   4. Test the system with different calculation methods');
}

seedAdjustmentTemplates().catch(console.error);
