import React from 'react';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import api from '../../lib/api/client';

// API functions using authenticated axios client
async function listTemplates(params = {}) {
  console.log('🔍 Fetching templates with params:', params);
  try {
    const response = await api.get('/payroll/adjustment-templates', { params });
    console.log('Templates response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Templates fetch error:', error);
    throw error;
  }
}

async function createTemplate(data) {
  console.log('🔍 Creating template:', data);
  try {
    const response = await api.post('/payroll/adjustment-templates', data);
    console.log('Create template response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Create template error:', error);
    throw error;
  }
}

async function updateTemplate(id, data) {
  console.log('🔍 Updating template:', id, data);
  try {
    const response = await api.put(`/payroll/adjustment-templates/${id}`, data);
    console.log('Update template response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Update template error:', error);
    throw error;
  }
}

async function deleteTemplate(id) {
  console.log('🔍 Deleting template:', id);
  try {
    const response = await api.delete(`/payroll/adjustment-templates/${id}`);
    console.log('Delete template response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Delete template error:', error);
    throw error;
  }
}

export default function AdjustmentTemplates() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);

  const [loading, setLoading] = React.useState(false);
  const [templates, setTemplates] = React.useState([]);
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState(null);

  // Form state
  const [formData, setFormData] = React.useState({
    name: '',
    code: '',
    description: '',
    type: 'allowance',
    calculation_method: 'percentage',
    default_value: '',
    frequency: 'recurring',
    is_taxable: true,
    category: 'Pay Additions'
  });

  const load = async () => {
    setLoading(true);
    try {
      const result = await listTemplates({ pageSize: 100 });
      setTemplates(result?.data || []);
    } catch (e) {
      notify.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { load(); }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      description: '',
      type: 'allowance',
      calculation_method: 'percentage',
      default_value: '',
      frequency: 'recurring',
      is_taxable: true,
      category: 'Pay Additions'
    });
    setEditing(null);
    setShowForm(false);
  };

  const onEdit = (template) => {
    setFormData({
      name: template.name,
      code: template.code,
      description: template.description || '',
      type: template.type,
      calculation_method: template.calculation_method,
      default_value: template.default_value.toString(),
      frequency: template.frequency,
      is_taxable: template.is_taxable,
      category: template.category || 'Pay Additions'
    });
    setEditing(template);
    setShowForm(true);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        default_value: parseFloat(formData.default_value),
        code: formData.code.toUpperCase().replace(/\s+/g, '_')
      };

      if (editing) {
        await updateTemplate(editing.id, payload);
        notify.success('Template updated successfully');
      } else {
        await createTemplate(payload);
        notify.success('Template created successfully');
      }
      
      resetForm();
      load();
    } catch (e) {
      notify.error('Failed to save template');
    }
  };

  const onDelete = async (template) => {
    if (!window.confirm(`Delete template "${template.name}"? This cannot be undone.`)) {
      return;
    }
    
    try {
      await deleteTemplate(template.id);
      notify.success('Template deleted successfully');
      load();
    } catch (e) {
      notify.error('Failed to delete template');
    }
  };

  if (!canManage) {
    return (
      <div className="card">
        <h2>Access Denied</h2>
        <p>You don't have permission to manage adjustment templates.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Adjustment Templates</h2>
        <button 
          type="button" 
          className="button button-primary"
          onClick={() => setShowForm(true)}
        >
          + Create Template
        </button>
      </div>

      <p style={{ color: 'var(--color-muted)', marginBottom: 16 }}>
        Manage company-wide adjustment templates for recurring allowances and deductions.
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
            <h3 style={{ margin: 0 }}>
              {editing ? 'Edit Template' : 'Create New Template'}
            </h3>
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
                Template Name *:
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g., Housing Allowance"
                  required
                  style={{ width: '100%' }}
                />
              </label>
            </div>
            
            <div>
              <label>
                Code *:
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({...formData, code: e.target.value})}
                  placeholder="e.g., HOUSING_ALLOW"
                  required
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <label>
                Description:
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Optional description"
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            <div>
              <label>
                Type *:
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({...formData, type: e.target.value, category: e.target.value === 'allowance' ? 'Pay Additions' : 'Pay Deductions'})}
                  style={{ width: '100%' }}
                >
                  <option value="allowance">Allowance</option>
                  <option value="deduction">Deduction</option>
                </select>
              </label>
            </div>

            <div>
              <label>
                Calculation Method *:
                <select
                  value={formData.calculation_method}
                  onChange={(e) => setFormData({...formData, calculation_method: e.target.value})}
                  style={{ width: '100%' }}
                >
                  <option value="percentage">Percentage of Basic Pay</option>
                  <option value="fixed">Fixed Amount (ZMW)</option>
                </select>
              </label>
            </div>

            <div>
              <label>
                Default Value *:
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={formData.calculation_method === 'percentage' ? 100 : undefined}
                  value={formData.default_value}
                  onChange={(e) => setFormData({...formData, default_value: e.target.value})}
                  placeholder={formData.calculation_method === 'percentage' ? 'e.g., 25 (for 25%)' : 'e.g., 500.00'}
                  required
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            <div>
              <label>
                Frequency *:
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({...formData, frequency: e.target.value})}
                  style={{ width: '100%' }}
                >
                  <option value="recurring">Recurring (Auto-applied)</option>
                  <option value="once-off">Once-off (Manual only)</option>
                </select>
              </label>
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={formData.is_taxable}
                  onChange={(e) => setFormData({...formData, is_taxable: e.target.checked})}
                />
                Taxable (subject to PAYE)
              </label>
            </div>

            <div style={{ gridColumn: 'span 2', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="button" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" className="button button-primary">
                {editing ? 'Update Template' : 'Create Template'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Templates List */}
      <div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 20 }}>Loading templates...</div>
        ) : templates.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: 40,
            color: 'var(--color-muted)'
          }}>
            <div>📋 No adjustment templates found</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>
              Create your first template to get started.
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {templates.map((template) => (
              <div
                key={template.id}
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
                        {template.name}
                      </h4>
                      <span style={{ 
                        fontSize: 12, 
                        padding: '2px 8px',
                        borderRadius: 12,
                        backgroundColor: template.type === 'allowance' ? '#28a745' : '#dc3545',
                        color: 'white'
                      }}>
                        {template.code}
                      </span>
                      <span style={{ 
                        fontSize: 12, 
                        padding: '2px 8px',
                        borderRadius: 12,
                        backgroundColor: template.frequency === 'recurring' ? '#17a2b8' : '#6c757d',
                        color: 'white'
                      }}>
                        {template.frequency}
                      </span>
                    </div>
                    
                    {template.description && (
                      <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 8 }}>
                        {template.description}
                      </div>
                    )}
                    
                    <div style={{ display: 'flex', gap: 16, fontSize: 14 }}>
                      <span>
                        <strong>Value:</strong> {template.default_value}
                        {template.calculation_method === 'percentage' ? '% of basic pay' : ' ZMW fixed'}
                      </span>
                      <span>
                        <strong>Tax:</strong> {template.is_taxable ? 'Taxable' : 'Non-taxable'}
                      </span>
                      <span>
                        <strong>Status:</strong> {template.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button 
                      className="button button-small" 
                      onClick={() => onEdit(template)}
                      style={{ fontSize: 12 }}
                    >
                      Edit
                    </button>
                    <button 
                      className="button button-small" 
                      onClick={() => onDelete(template)}
                      style={{ fontSize: 12, backgroundColor: '#dc3545' }}
                    >
                      Delete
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
