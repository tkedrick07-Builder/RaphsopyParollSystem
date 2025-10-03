require('dotenv').config();

async function quickTest() {
  console.log('Testing adjustment number generation logic...');
  
  // Test the number generation logic without database
  function generateAdjustmentNumber(year, latestNumber) {
    let nextSequence = 1;
    if (latestNumber) {
      const match = latestNumber.match(/ADJ-(\d{4})-(\d{3})/);
      if (match && parseInt(match[1]) === year) {
        nextSequence = parseInt(match[2]) + 1;
      }
    }
    return `ADJ-${year}-${String(nextSequence).padStart(3, '0')}`;
  }
  
  // Test cases
  const tests = [
    { year: 2025, latest: null, expected: 'ADJ-2025-001' },
    { year: 2025, latest: 'ADJ-2025-001', expected: 'ADJ-2025-002' },
    { year: 2025, latest: 'ADJ-2025-005', expected: 'ADJ-2025-006' },
    { year: 2024, latest: 'ADJ-2025-005', expected: 'ADJ-2024-001' },
  ];
  
  let allPassed = true;
  
  tests.forEach((test, index) => {
    const result = generateAdjustmentNumber(test.year, test.latest);
    const passed = result === test.expected;
    console.log(`Test ${index + 1}: ${passed ? 'PASS' : 'FAIL'}`);
    console.log(`  Year: ${test.year}, Latest: ${test.latest || 'none'}`);
    console.log(`  Expected: ${test.expected}, Got: ${result}`);
    if (!passed) allPassed = false;
  });
  
  console.log(`\nAll tests ${allPassed ? 'PASSED' : 'FAILED'}`);
  
  if (allPassed) {
    console.log('\n✅ Adjustment number generation logic is working correctly!');
  } else {
    console.log('\n❌ Adjustment number generation logic has issues.');
  }
}

quickTest().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
