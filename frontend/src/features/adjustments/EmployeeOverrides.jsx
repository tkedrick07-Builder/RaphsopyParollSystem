import React from 'react';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import api from '../../lib/api/client';

// API functions using authenticated axios client
async function listTemplates() {
  console.log('🔍 Fetching active templates');
  try {
    const response = await api.get('/payroll/adjustment-templates', {
      params: { is_active: true, pageSize: 100 }
    });
    console.log('Templates response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Templates fetch error:', error);
    throw error;
  }
}

async function listEmployees() {
  console.log('🔍 Fetching active employees');1
  try {
    const response = await api.get('/employees', {
      params: { employment_status: 'active', pageSize: 100 }
    });
    console.log('Employees response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Employees fetch error:', error);
    throw error;
  }
}

async function listOverrides(params = {}) {
  console.log('🔍 Fetching employee overrides with params:', params);
  try {
    const response = await api.get('/payroll/employee-overrides', { params });
    console.log('Overrides response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Overrides fetch error:', error);
    throw error;
  }
}

async function createOverride(data) {
  console.log('🔍 Creating override:', data);
  try {
    const response = await api.post('/payroll/employee-overrides', data);
    console.log('Create override response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Create override error:', error);
    throw error;
  }
}

async function deleteOverride(id) {
  console.log('🔍 Deleting override:', id);
  try {
    const response = await api.delete(`/payroll/employee-overrides/${id}`);
    console.log('Delete override response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Delete override error:', error);
    throw error;
  }
}

export default function EmployeeOverrides() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);

  const [loading, setLoading] = React.useState(false);
  const [templates, setTemplates] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);
  const [overrides, setOverrides] = React.useState([]);
  const [showForm, setShowForm] = React.useState(false);

  // Form state
  // Default start month (YYYY-MM)
  const defaultStartMonth = React.useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const [formData, setFormData] = React.useState({
    employee_id: '',
    template_id: '',
    custom_value: '',
    start_month: '',
    duration_months: '',
    notes: '',
    is_taxable_override: null
  });

  const [selectedTemplate, setSelectedTemplate] = React.useState(null);
  const [employeeSearch, setEmployeeSearch] = React.useState('');
  const [templateSearch, setTemplateSearch] = React.useState('');

  const load = async () => {
    setLoading(true);
    console.log('🔄 Loading Employee Overrides data...');
    
    try {
      const [templatesResult, employeesResult, overridesResult] = await Promise.all([
        listTemplates(),
        listEmployees(),
        listOverrides({ pageSize: 200 })
      ]);
      
      console.log('📋 Templates loaded:', templatesResult?.data?.length || 0);
      console.log('👥 Employees loaded:', (employeesResult?.results || employeesResult?.data || []).length);
      console.log('🔧 Overrides loaded:', overridesResult?.data?.length || 0);
      
      const templateData = templatesResult?.data || [];
      const employeeData = employeesResult?.results || employeesResult?.data || [];
      const overrideData = overridesResult?.data || [];
      
      setTemplates(templateData);
      setEmployees(employeeData);
      setOverrides(overrideData);
      
      console.log('✅ All data loaded successfully!');
      console.log('   Templates in state:', templateData.length);
      console.log('   Employees in state:', employeeData.length);
      
    } catch (e) {
      console.error('❌ Failed to load data:', e);
      notify.error(`Failed to load data: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { 
    // initialize default start month on first render
    setFormData((prev) => ({ ...prev, start_month: defaultStartMonth }));
    load(); 
  }, [defaultStartMonth]);

  const resetForm = () => {
    setFormData({
      employee_id: '',
      template_id: '',
      custom_value: '',
      start_month: defaultStartMonth,
      duration_months: '',
      notes: '',
      is_taxable_override: null
    });
    setSelectedTemplate(null);
    setShowForm(false);
  };

  const onTemplateChange = (templateId) => {
    const template = templates.find(t => t.id === templateId);
    setSelectedTemplate(template);
    setFormData({
      ...formData,
      template_id: templateId,
      custom_value: template ? template.default_value.toString() : ''
    });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        employee_id: formData.employee_id,
        template_id: formData.template_id,
        custom_value: parseFloat(formData.custom_value),
        start_month: formData.start_month, // YYYY-MM
        duration_months: formData.duration_months ? parseInt(formData.duration_months) : null,
        notes: formData.notes || null,
        is_taxable_override: formData.is_taxable_override
      };

      await createOverride(payload);
      notify.success('Employee override created successfully');
      resetForm();
      load();
    } catch (e) {
      notify.error('Failed to create override');
    }
  };

  const onDelete = async (override) => {
    if (!window.confirm(`Remove ${override.template_name} override for ${override.first_name} ${override.last_name}?`)) {
      return;
    }
    
    try {
      await deleteOverride(override.id);
      notify.success('Override removed successfully');
      load();
    } catch (e) {
      notify.error('Failed to remove override');
    }
  };

  const calculateAmount = (template, customValue, employee) => {
    if (!template || !customValue || !employee?.basic_pay) return 0;
    
    const value = parseFloat(customValue);
    const basicPay = parseFloat(employee.basic_pay);
    
    if (template.calculation_method === 'percentage') {
      return (basicPay * value) / 100;
    } else {
      return value;
    }
  };

  // Filter employees based on search
  const filteredEmployees = employees.filter(emp => {
    if (!employeeSearch) return true;
    const searchTerm = employeeSearch.toLowerCase();
    return (
      (emp.first_name && emp.first_name.toLowerCase().includes(searchTerm)) ||
      (emp.last_name && emp.last_name.toLowerCase().includes(searchTerm)) ||
      (emp.employee_id && emp.employee_id.toLowerCase().includes(searchTerm)) ||
      (emp.email && emp.email.toLowerCase().includes(searchTerm))
    );
  });

  // Filter templates based on search
  const filteredTemplates = templates.filter(tmpl => {
    if (!templateSearch) return true;
    const searchTerm = templateSearch.toLowerCase();
    return (
      tmpl.name.toLowerCase().includes(searchTerm) ||
      tmpl.code.toLowerCase().includes(searchTerm) ||
      (tmpl.description && tmpl.description.toLowerCase().includes(searchTerm))
    );
  });

  if (!canManage) {
    return (
      <div className="card">
        <h2>Access Denied</h2>
        <p>You don't have permission to manage employee overrides.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Employee Adjustment Overrides</h2>
        <button 
          type="button" 
          className="button button-primary"
          onClick={() => setShowForm(true)}
        >
          + Apply Template to Employee
        </button>
      </div>

      <p style={{ color: 'var(--color-muted)', marginBottom: 16 }}>
        Apply adjustment templates to specific employees with custom rates or durations.
      </p>

      {/* Form */}
      {showForm && (
        <div style={{ 
          marginBottom: 24, 
          padding: 20, 
          border: '2px solid var(--color-primary)', 
          borderRadius: 12,
          backgroundColor: 'rgba(52, 152, 219, 0.05)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Apply Adjustment Template</h3>
            <button onClick={resetForm} style={{ 
              background: 'none', 
              border: 'none', 
              fontSize: 18, 
              cursor: 'pointer'
            }}>×</button>
          </div>

          <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16, gridTemplateColumns: '1fr 1fr' }}>
            <div>
              <label>
                Employee * (Search by name):
                <div style={{ marginBottom: 8 }}>
                  <input
                    type="text"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    placeholder="Type to search employees..."
                    style={{ width: '100%', marginBottom: 4 }}
                  />
                </div>
                <select
                  value={formData.employee_id}
                  onChange={(e) => setFormData({...formData, employee_id: e.target.value})}
                  required
                  style={{ width: '100%' }}
                >
                  <option value="">Select employee... ({filteredEmployees.length} found)</option>
                  {filteredEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name || 'Unknown'} {emp.last_name || 'Employee'} 
                      {emp.basic_pay ? ` - ZMW ${parseFloat(emp.basic_pay).toLocaleString()}` : ' - No basic pay set'}
                    </option>
                  ))}
                </select>
                <small style={{ fontSize: 12, opacity: 0.7 }}>
                  Showing {filteredEmployees.length} of {employees.length} employees
                </small>
              </label>
            </div>

            <div>
              <label>
                Adjustment Template * (Search by name):
                <div style={{ marginBottom: 8 }}>
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Type to search templates..."
                    style={{ width: '100%', marginBottom: 4 }}
                  />
                </div>
                <select
                  value={formData.template_id}
                  onChange={(e) => onTemplateChange(e.target.value)}
                  required
                  style={{ width: '100%' }}
                >
                  <option value="">Select template... ({filteredTemplates.length} found)</option>
                  {filteredTemplates.map(template => (
                    <option key={template.id} value={template.id}>
                      {template.name} ({template.type}) - 
                      {template.calculation_method === 'percentage' ? 
                        ` ${template.default_value}% of basic pay` : 
                        ` ZMW ${template.default_value} fixed`
                      }
                    </option>
                  ))}
                </select>
                <small style={{ fontSize: 12, opacity: 0.7 }}>
                  Showing {filteredTemplates.length} of {templates.length} templates
                </small>
              </label>
            </div>

            {selectedTemplate && (
              <>
                <div>
                  <label>
                    Custom Value *:
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={selectedTemplate.calculation_method === 'percentage' ? 100 : undefined}
                      value={formData.custom_value}
                      onChange={(e) => setFormData({...formData, custom_value: e.target.value})}
                      placeholder={selectedTemplate.calculation_method === 'percentage' ? 
                        `Default: ${selectedTemplate.default_value}%` : 
                        `Default: ZMW ${selectedTemplate.default_value}`
                      }
                      required
                      style={{ width: '100%' }}
                    />
                  </label>
                  <small style={{ fontSize: 12, opacity: 0.7 }}>
                    {selectedTemplate.calculation_method === 'percentage' ? 
                      'Enter percentage (e.g., 15 for 15%)' : 
                      'Enter fixed amount in ZMW'
                    }
                  </small>
                </div>

                <div>
                  <label>
                    Start Month *:
                    <input
                      type="month"
                      value={formData.start_month || ''}
                      onChange={(e) => setFormData({...formData, start_month: e.target.value})}
                      required
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>

                {selectedTemplate?.frequency === 'recurring' && (
                  <div>
                    <label>
                      Duration (Months):
                      <input
                        type="number"
                        min="1"
                        max="999"
                        value={formData.duration_months}
                        onChange={(e) => setFormData({...formData, duration_months: e.target.value})}
                        placeholder="Leave empty for indefinite"
                        style={{ width: '100%' }}
                      />
                    </label>
                    <small style={{ fontSize: 12, opacity: 0.7 }}>
                      Leave empty for indefinite; or specify months (e.g., 2, 12, 999)
                    </small>
                  </div>
                )}

                <div>
                  <label>
                    Tax Override:
                    <select
                      value={formData.is_taxable_override === null ? 'default' : formData.is_taxable_override ? 'true' : 'false'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData({...formData, is_taxable_override: val === 'default' ? null : val === 'true'});
                      }}
                      style={{ width: '100%' }}
                    >
                      <option value="default">Use template default ({selectedTemplate.is_taxable ? 'Taxable' : 'Non-taxable'})</option>
                      <option value="true">Override: Taxable</option>
                      <option value="false">Override: Non-taxable</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            <div style={{ gridColumn: 'span 2' }}>
              <label>
                Notes:
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="e.g., Manager level allowance, Special project bonus, etc."
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            {/* Preview calculation */}
            {selectedTemplate && formData.employee_id && formData.custom_value && (
              <div style={{ 
                gridColumn: 'span 2', 
                padding: 12, 
                backgroundColor: 'rgba(40, 167, 69, 0.1)', 
                borderRadius: 6,
                border: '1px solid rgba(40, 167, 69, 0.3)'
              }}>
                <h4 style={{ margin: '0 0 8px 0', color: '#28a745' }}>💰 Calculation Preview:</h4>
                {(() => {
                  const employee = employees.find(e => e.id === formData.employee_id);
                  if (!employee?.basic_pay) {
                    return <p style={{ margin: 0, fontSize: 14 }}>⚠️ Employee has no basic pay set - cannot calculate amount</p>;
                  }
                  
                  const amount = calculateAmount(selectedTemplate, formData.custom_value, employee);
                  return (
                    <div style={{ fontSize: 14 }}>
                      <p style={{ margin: '0 0 4px 0' }}>
                        <strong>Employee:</strong> {employee.first_name} {employee.last_name} (Basic Pay: ZMW {parseFloat(employee.basic_pay).toLocaleString()})
                      </p>
                      <p style={{ margin: '0 0 4px 0' }}>
                        <strong>Calculation:</strong> {
                          selectedTemplate.calculation_method === 'percentage' 
                            ? `ZMW ${parseFloat(employee.basic_pay).toLocaleString()} × ${formData.custom_value}% = ZMW ${amount.toLocaleString()}`
                            : `Fixed amount: ZMW ${parseFloat(formData.custom_value).toLocaleString()}`
                        }
                      </p>
                      <p style={{ margin: 0 }}>
                        <strong>Monthly Amount:</strong> <span style={{ fontSize: 16, fontWeight: 600 }}>ZMW {amount.toLocaleString()}</span>
                      </p>
                    </div>
                  );
                })()}
              </div>
            )}

            <div style={{ gridColumn: 'span 2', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="button" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" className="button button-primary">
                Apply Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Overrides List */}
      <div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 20 }}>Loading overrides...</div>
        ) : overrides.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: 40,
            color: 'var(--color-muted)'
          }}>
            <div>👥 No employee overrides found</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>
              Apply adjustment templates to specific employees to get started.
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {overrides.map((override) => (
              <div
                key={override.id}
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
                        {override.first_name} {override.last_name} - {override.template_name}
                      </h4>
                      <span style={{ 
                        fontSize: 12, 
                        padding: '2px 8px',
                        borderRadius: 12,
                        backgroundColor: override.template_type === 'allowance' ? '#28a745' : '#dc3545',
                        color: 'white'
                      }}>
                        {override.template_code}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', gap: 16, fontSize: 14, marginBottom: 8 }}>
                      <span>
                        <strong>Value:</strong> {override.custom_value}
                        {override.calculation_method === 'percentage' ? '% of basic pay' : ' ZMW fixed'}
                      </span>
                      <span><strong>Start:</strong> {override.start_date}</span>
                      {override.end_date && <span><strong>End:</strong> {override.end_date}</span>}
                      {override.duration_months && <span><strong>Duration:</strong> {override.duration_months} months</span>}
                    </div>
                    
                    {override.notes && (
                      <div style={{ fontSize: 14, opacity: 0.8, fontStyle: 'italic' }}>
                        "{override.notes}"
                      </div>
                    )}
                  </div>
                  
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button 
                      className="button button-small" 
                      onClick={() => onDelete(override)}
                      style={{ fontSize: 12, backgroundColor: '#dc3545' }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
