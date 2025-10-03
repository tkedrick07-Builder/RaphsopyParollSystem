import React from 'react';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { listAdjustments, createAdjustment, updateAdjustment, deleteAdjustment } from './api';

// Business-friendly adjustment categories instead of technical codes
const ADJUSTMENT_CATEGORIES = {
  'Pay Additions': [
    { code: 'OVERTIME', name: 'Overtime Pay', description: 'Extra hours worked', type: 'allowance', taxable: true },
    { code: 'BONUS', name: 'Performance Bonus', description: 'One-time performance reward', type: 'allowance', taxable: true },
    { code: 'ALLOWANCE_TRANSPORT', name: 'Transport Allowance', description: 'Travel/commute reimbursement', type: 'allowance', taxable: false },
    { code: 'ALLOWANCE_MEAL', name: 'Meal Allowance', description: 'Food/lunch allowance', type: 'allowance', taxable: false },
    { code: 'ALLOWANCE_HOUSING', name: 'Housing Allowance', description: 'Accommodation support', type: 'allowance', taxable: true },
    { code: 'COMMISSION', name: 'Sales Commission', description: 'Commission on sales performance', type: 'allowance', taxable: true },
    { code: 'BACKPAY', name: 'Back Pay', description: 'Retroactive salary adjustment', type: 'allowance', taxable: true },
  ],
  'Pay Deductions': [
    { code: 'LOAN', name: 'Employee Loan', description: 'Loan repayment deduction', type: 'deduction', taxable: false },
    { code: 'ADVANCE', name: 'Salary Advance', description: 'Advance salary repayment', type: 'deduction', taxable: false },
    { code: 'MEDICAL', name: 'Medical Insurance', description: 'Health insurance premium', type: 'deduction', taxable: false },
    { code: 'UNIFORM', name: 'Uniform Cost', description: 'Company uniform deduction', type: 'deduction', taxable: false },
    { code: 'DISCIPLINARY', name: 'Disciplinary Fine', description: 'Penalty or fine', type: 'deduction', taxable: false },
    { code: 'GARNISHMENT', name: 'Court Order', description: 'Legal garnishment', type: 'deduction', taxable: false },
    { code: 'OTHER_DEDUCTION', name: 'Other Deduction', description: 'Miscellaneous deduction', type: 'deduction', taxable: false },
  ]
};

function EmployeeSearchBox({ value, onChange, onEmployeeSelect, placeholder }) {
  const [employees, setEmployees] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [showDropdown, setShowDropdown] = React.useState(false);

  // Mock employee search - in real system, this would call an API
  const searchEmployees = async (query) => {
    if (!query || query.length < 2) {
      setEmployees([]);
      return;
    }
    
    setLoading(true);
    // Simulated search - replace with actual API call
    setTimeout(() => {
      const mockEmployees = [
        { id: '123e4567-e89b-12d3-a456-426614174001', name: 'John Doe', employee_number: 'EMP001' },
        { id: '123e4567-e89b-12d3-a456-426614174002', name: 'Jane Smith', employee_number: 'EMP002' },
        { id: '123e4567-e89b-12d3-a456-426614174003', name: 'Mike Johnson', employee_number: 'EMP003' },
        { id: '123e4567-e89b-12d3-a456-426614174004', name: 'Sarah Wilson', employee_number: 'EMP004' },
      ];
      
      const filtered = mockEmployees.filter(emp => 
        emp.name.toLowerCase().includes(query.toLowerCase()) ||
        emp.employee_number.toLowerCase().includes(query.toLowerCase())
      );
      
      setEmployees(filtered);
      setLoading(false);
      setShowDropdown(true);
    }, 300);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          searchEmployees(e.target.value);
        }}
        placeholder={placeholder}
        style={{ width: '100%' }}
      />
      
      {showDropdown && employees.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          backgroundColor: 'var(--color-card-bg, white)',
          border: '1px solid #2b3759',
          borderRadius: 4,
          maxHeight: 200,
          overflowY: 'auto',
          zIndex: 1000,
          marginTop: 2
        }}>
          {employees.map(emp => (
            <div
              key={emp.id}
              style={{
                padding: '8px 12px',
                cursor: 'pointer',
                borderBottom: '1px solid #2b3759'
              }}
              onClick={() => {
                onChange(`${emp.name} (${emp.employee_number})`);
                setShowDropdown(false);
                // Store the actual employee ID using the onEmployeeSelect callback
                if (onEmployeeSelect) {
                  onEmployeeSelect(emp.id);
                }
              }}
              onMouseEnter={(e) => e.target.style.backgroundColor = '#2b3759'}
              onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
            >
              <div style={{ fontWeight: 600 }}>{emp.name}</div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>{emp.employee_number}</div>
            </div>
          ))}
        </div>
      )}
      
      {loading && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          padding: 8,
          textAlign: 'center',
          fontSize: '12px',
          opacity: 0.7
        }}>
          Searching employees...
        </div>
      )}
    </div>
  );
}

export default function SimpleAdjustments() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);

  const today = new Date();
  const [year, setYear] = React.useState(today.getFullYear());
  const [month, setMonth] = React.useState(today.getMonth() + 1);
  const [loading, setLoading] = React.useState(false);
  const [items, setItems] = React.useState([]);
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  
  // Simplified form state
  const [selectedCategory, setSelectedCategory] = React.useState('Pay Additions');
  const [selectedAdjustment, setSelectedAdjustment] = React.useState('');
  const [employeeSearch, setEmployeeSearch] = React.useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [description, setDescription] = React.useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await listAdjustments({ year, month, pageSize: 200 });
      setItems(res?.results || []);
    } catch (e) {
      notify.error('Failed to load adjustments');
    } finally { 
      setLoading(false); 
    }
  };

  React.useEffect(() => { load(); }, [year, month]);

  const getAdjustmentTemplate = () => {
    const allAdjustments = Object.values(ADJUSTMENT_CATEGORIES).flat();
    return allAdjustments.find(adj => adj.code === selectedAdjustment);
  };

  const onSubmit = async () => {
    try {
      const template = getAdjustmentTemplate();
      if (!template || !employeeSearch || !amount) {
        notify.error('Please fill in all required fields');
        return;
      }

      if (!selectedEmployeeId) {
        notify.error('Please select a valid employee from the search results');
        return;
      }

      const payload = {
        employee_id: selectedEmployeeId,
        period_year: year,
        period_month: month,
        type: template.type,
        code: template.code,
        description: description || template.description,
        amount: parseFloat(amount),
        taxable: template.taxable
      };

      if (editing) {
        await updateAdjustment(editing.id, payload);
        notify.success('Adjustment updated successfully');
      } else {
        await createAdjustment(payload);
        notify.success('Adjustment created successfully');
      }
      
      onClear();
      load();
    } catch (e) {
      notify.error('Failed to save adjustment');
    }
  };

  const onClear = () => {
    setEditing(null);
    setShowForm(false);
    setSelectedCategory('Pay Additions');
    setSelectedAdjustment('');
    setEmployeeSearch('');
    setSelectedEmployeeId('');
    setAmount('');
    setDescription('');
  };

  const onEdit = (item) => {
    setEditing(item);
    setShowForm(true);
    
    // Find which category this adjustment belongs to
    let foundCategory = null;
    let foundTemplate = null;
    
    for (const [category, templates] of Object.entries(ADJUSTMENT_CATEGORIES)) {
      const template = templates.find(t => t.code === item.code);
      if (template) {
        foundCategory = category;
        foundTemplate = template;
        break;
      }
    }
    
    setSelectedCategory(foundCategory || 'Pay Additions');
    setSelectedAdjustment(item.code);
    const employeeDisplay = `Employee ${item.employee_id.slice(0, 8)}...`; // Show partial UUID until we load employee name
    setEmployeeSearch(employeeDisplay);
    setSelectedEmployeeId(item.employee_id);
    setAmount(item.amount.toString());
    setDescription(item.description || '');
  };

  const onDelete = async (item) => {
    if (!window.confirm(`Are you sure you want to delete this ${item.code} adjustment?`)) {
      return;
    }
    
    try {
      await deleteAdjustment(item.id);
      notify.success('Adjustment deleted successfully');
      load();
    } catch (e) {
      notify.error('Failed to delete adjustment');
    }
  };

  const formatAdjustmentType = (type, code) => {
    const allAdjustments = Object.values(ADJUSTMENT_CATEGORIES).flat();
    const template = allAdjustments.find(adj => adj.code === code);
    return template ? template.name : code;
  };

  const getMonthName = (monthNum) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                   'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[monthNum - 1] || monthNum;
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Payroll Adjustments</h2>
        {canManage && (
          <button 
            type="button" 
            className="button button-primary"
            onClick={() => setShowForm(true)}
          >
            + Add Adjustment
          </button>
        )}
      </div>

      {/* Period Selection */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
        <label>
          Period: 
          <select value={`${year}-${month}`} onChange={(e) => {
            const [newYear, newMonth] = e.target.value.split('-');
            setYear(parseInt(newYear));
            setMonth(parseInt(newMonth));
          }}>
            {Array.from({ length: 12 }, (_, i) => {
              const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
              const y = date.getFullYear();
              const m = date.getMonth() + 1;
              return (
                <option key={`${y}-${m}`} value={`${y}-${m}`}>
                  {getMonthName(m)} {y}
                </option>
              );
            })}
          </select>
        </label>
        <button type="button" className="button" onClick={load} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {/* Add/Edit Form */}
      {showForm && canManage && (
        <div style={{ 
          marginBottom: 24, 
          padding: 20, 
          border: '2px solid var(--color-primary, #3498db)', 
          borderRadius: 12,
          backgroundColor: 'rgba(52, 152, 219, 0.05)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, color: 'var(--color-primary)' }}>
              {editing ? 'Edit Adjustment' : 'Add New Adjustment'}
            </h3>
            <button onClick={onClear} style={{ 
              background: 'none', 
              border: 'none', 
              fontSize: 18, 
              cursor: 'pointer',
              color: 'var(--color-muted)'
            }}>×</button>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            {/* Step 1: Choose Category */}
            <div>
              <h4 style={{ margin: '0 0 8px 0' }}>1. Choose Category:</h4>
              <div style={{ display: 'flex', gap: 8 }}>
                {Object.keys(ADJUSTMENT_CATEGORIES).map(category => (
                  <button
                    key={category}
                    type="button"
                    className={selectedCategory === category ? 'button button-primary' : 'button'}
                    onClick={() => {
                      setSelectedCategory(category);
                      setSelectedAdjustment('');
                    }}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Choose Adjustment Type */}
            {selectedCategory && (
              <div>
                <h4 style={{ margin: '0 0 8px 0' }}>2. Choose Adjustment Type:</h4>
                <select 
                  value={selectedAdjustment} 
                  onChange={(e) => setSelectedAdjustment(e.target.value)}
                  style={{ width: '100%', padding: '8px' }}
                >
                  <option value="">Select adjustment type...</option>
                  {ADJUSTMENT_CATEGORIES[selectedCategory].map(adj => (
                    <option key={adj.code} value={adj.code}>
                      {adj.name} - {adj.description}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Step 3: Employee and Details */}
            {selectedAdjustment && (
              <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
                <div>
                  <label>
                    3. Employee:
                    <EmployeeSearchBox
                      value={employeeSearch}
                      onChange={setEmployeeSearch}
                      onEmployeeSelect={setSelectedEmployeeId}
                      placeholder="Search by name or employee number..."
                    />
                  </label>
                </div>
                
                <div>
                  <label>
                    Amount (ZMW):
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>
                
                <div style={{ gridColumn: 'span 2' }}>
                  <label>
                    Description (optional):
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={getAdjustmentTemplate()?.description || 'Enter description...'}
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Submit Button */}
            {selectedAdjustment && employeeSearch && amount && (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="button" onClick={onClear}>
                  Cancel
                </button>
                <button type="button" className="button button-primary" onClick={onSubmit}>
                  {editing ? 'Update Adjustment' : 'Create Adjustment'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Adjustments List */}
      <div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 20 }}>Loading adjustments...</div>
        ) : items.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: 40,
            color: 'var(--color-muted)',
            fontSize: 16
          }}>
            <div>📊 No adjustments found for {getMonthName(month)} {year}</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>
              {canManage ? 'Click "Add Adjustment" to create the first one.' : 'Contact your HR manager to add adjustments.'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  border: '1px solid #2b3759',
                  borderRadius: 8,
                  padding: 16,
                  backgroundColor: 'var(--color-card-bg)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                      <h4 style={{ margin: 0, color: 'var(--color-primary)' }}>
                        {formatAdjustmentType(item.type, item.code)}
                      </h4>
                      <span style={{ 
                        fontSize: 12, 
                        padding: '2px 8px',
                        borderRadius: 12,
                        backgroundColor: item.type === 'allowance' ? '#28a745' : '#dc3545',
                        color: 'white'
                      }}>
                        {item.adjustment_number || `${item.type.toUpperCase()}-${item.code}`}
                      </span>
                    </div>
                    
                    <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 8 }}>
                      {item.description}
                    </div>
                    
                    <div style={{ display: 'flex', gap: 16, fontSize: 14 }}>
                      <span>Employee: {item.employee_id?.slice(0, 8)}...</span>
                      <span>Period: {getMonthName(item.period_month)} {item.period_year}</span>
                      <span style={{ fontWeight: 600 }}>
                        Amount: ZMW {parseFloat(item.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                  
                  {canManage && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button 
                        className="button button-small" 
                        onClick={() => onEdit(item)}
                        style={{ fontSize: 12 }}
                      >
                        Edit
                      </button>
                      <button 
                        className="button button-small" 
                        onClick={() => onDelete(item)}
                        style={{ fontSize: 12, backgroundColor: '#dc3545' }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
