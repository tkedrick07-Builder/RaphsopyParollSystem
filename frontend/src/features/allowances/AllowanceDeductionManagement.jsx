import React from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';
import Skeleton from '../../components/Skeleton';
import Pagination from '../../components/Pagination';
import { 
  listAllowanceTypes, 
  listDeductionTypes,
  createAllowanceType,
  createDeductionType,
  updateAllowanceType,
  updateDeductionType,
  deleteAllowanceType,
  deleteDeductionType,
  listEmployeeAllowances,
  listEmployeeDeductions,
  assignAllowanceToEmployee,
  assignDeductionToEmployee,
  removeEmployeeAllowance,
  removeEmployeeDeduction,
  bulkAssignAllowances,
  bulkAssignDeductions
} from './api';
import { listEmployees } from '../employees/api';

function AllowanceTypeForm({ type, onClose, onSaved, isDeduction = false }) {
  const [formData, setFormData] = React.useState({
    name: type?.name || '',
    description: type?.description || '',
    is_taxable: type?.is_taxable ?? true,
    is_fixed: type?.is_fixed ?? false,
    default_amount: type?.default_amount || '',
    calculation_method: type?.calculation_method || 'fixed',
    is_active: type?.is_active ?? true
  });
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      notify.warning('Name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        default_amount: formData.default_amount === '' ? null : Number(formData.default_amount)
      };

      if (type?.id) {
        if (isDeduction) {
          await updateDeductionType(type.id, payload);
        } else {
          await updateAllowanceType(type.id, payload);
        }
        notify.success(`${isDeduction ? 'Deduction' : 'Allowance'} type updated`);
      } else {
        if (isDeduction) {
          await createDeductionType(payload);
        } else {
          await createAllowanceType(payload);
        }
        notify.success(`${isDeduction ? 'Deduction' : 'Allowance'} type created`);
      }

      onSaved();
      onClose();
    } catch (error) {
      notify.error(`Failed to save: ${error?.response?.data?.message || error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'var(--color-background)',
        borderRadius: 12,
        padding: 24,
        maxWidth: 500,
        width: '90%',
        maxHeight: '80vh',
        overflow: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>
            {type?.id ? 'Edit' : 'Create'} {isDeduction ? 'Deduction' : 'Allowance'} Type
          </h3>
          <button 
            type="button" 
            onClick={onClose}
            style={{ 
              background: 'transparent', 
              border: 'none', 
              fontSize: 20, 
              cursor: 'pointer',
              color: 'var(--color-muted)'
            }}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Transport Allowance, Medical Deduction"
                style={{
                  width: '100%',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid #2b3759',
                  background: '#0f1730',
                  color: 'white'
                }}
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                placeholder="Optional description..."
                style={{
                  width: '100%',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid #2b3759',
                  background: '#0f1730',
                  color: 'white',
                  resize: 'vertical'
                }}
                disabled={isSubmitting}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                  Calculation Method
                </label>
                <select
                  value={formData.calculation_method}
                  onChange={(e) => setFormData({ ...formData, calculation_method: e.target.value })}
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                  disabled={isSubmitting}
                >
                  <option value="fixed">Fixed Amount</option>
                  <option value="percentage">Percentage of Basic</option>
                  <option value="formula">Custom Formula</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                  Default Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.default_amount}
                  onChange={(e) => setFormData({ ...formData, default_amount: e.target.value })}
                  placeholder={formData.calculation_method === 'percentage' ? '%' : 'Amount'}
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={formData.is_taxable}
                  onChange={(e) => setFormData({ ...formData, is_taxable: e.target.checked })}
                  disabled={isSubmitting}
                />
                <span>Taxable</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={formData.is_fixed}
                  onChange={(e) => setFormData({ ...formData, is_fixed: e.target.checked })}
                  disabled={isSubmitting}
                />
                <span>Fixed (No Override)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  disabled={isSubmitting}
                />
                <span>Active</span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 24 }}>
            <button 
              type="button" 
              className="button" 
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="button button-primary"
              disabled={isSubmitting || !formData.name.trim()}
            >
              {isSubmitting ? 'Saving...' : (type?.id ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EmployeeAssignmentModal({ type, onClose, isDeduction = false }) {
  const [selectedEmployees, setSelectedEmployees] = React.useState(new Set());
  const [amount, setAmount] = React.useState('');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const { data: employeesData } = useQuery(
    ['employees', { q: searchTerm, page, pageSize: 50 }], 
    () => listEmployees({ q: searchTerm, page, pageSize: 50 })
  );

  const employees = employeesData?.data || [];
  const meta = employeesData?.pagination || { page: 1, totalPages: 1 };

  const toggleEmployee = (empId) => {
    setSelectedEmployees(prev => {
      const newSet = new Set(prev);
      if (newSet.has(empId)) {
        newSet.delete(empId);
      } else {
        newSet.add(empId);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    if (selectedEmployees.size === employees.length) {
      setSelectedEmployees(new Set());
    } else {
      setSelectedEmployees(new Set(employees.map(e => e.id)));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedEmployees.size === 0) {
      notify.warning('Select at least one employee');
      return;
    }

    setIsSubmitting(true);
    try {
      const assignments = Array.from(selectedEmployees).map(employeeId => ({
        employee_id: employeeId,
        amount: amount === '' ? null : Number(amount),
        start_date: startDate || null,
        end_date: endDate || null,
        notes: notes.trim() || null
      }));

      if (isDeduction) {
        await bulkAssignDeductions(type.id, assignments);
        notify.success(`Assigned deduction to ${assignments.length} employee(s)`);
      } else {
        await bulkAssignAllowances(type.id, assignments);
        notify.success(`Assigned allowance to ${assignments.length} employee(s)`);
      }

      onClose();
    } catch (error) {
      notify.error(`Assignment failed: ${error?.response?.data?.message || error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!type) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'var(--color-background)',
        borderRadius: 12,
        padding: 24,
        maxWidth: 800,
        width: '90%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>
            Assign "{type.name}" to Employees
          </h3>
          <button 
            type="button" 
            onClick={onClose}
            style={{ 
              background: 'transparent', 
              border: 'none', 
              fontSize: 20, 
              cursor: 'pointer',
              color: 'var(--color-muted)'
            }}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Assignment Settings */}
          <div style={{ 
            border: '1px solid #2b3759', 
            borderRadius: 8, 
            padding: 16, 
            marginBottom: 16,
            background: 'rgba(43,55,89,0.05)'
          }}>
            <h4 style={{ margin: '0 0 16px 0' }}>Assignment Details</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                  Amount {type.calculation_method === 'percentage' ? '(%)' : '(ZMW)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Default: ${type.default_amount || 'Not set'}`}
                  style={{
                    width: '100%',
                    padding: 8,
                    borderRadius: 6,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: 8,
                    borderRadius: 6,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: 8,
                    borderRadius: 6,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes..."
                style={{
                  width: '100%',
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid #2b3759',
                  background: '#0f1730',
                  color: 'white'
                }}
              />
            </div>
          </div>

          {/* Employee Selection */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h4 style={{ margin: 0 }}>Select Employees ({selectedEmployees.size} selected)</h4>
              <input
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid #2b3759',
                  background: '#0f1730',
                  color: 'white',
                  width: 200
                }}
              />
            </div>

            <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid #2b3759', borderRadius: 8 }}>
              <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
                <thead style={{ position: 'sticky', top: 0, background: 'var(--color-background)' }}>
                  <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                    <th style={{ padding: '8px 4px' }}>
                      <input
                        type="checkbox"
                        checked={selectedEmployees.size === employees.length && employees.length > 0}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th style={{ padding: '8px 4px' }}>Employee ID</th>
                    <th style={{ padding: '8px 4px' }}>Name</th>
                    <th style={{ padding: '8px 4px' }}>Department</th>
                    <th style={{ padding: '8px 4px' }}>Basic Salary</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.id}>
                      <td style={{ padding: '8px 4px' }}>
                        <input
                          type="checkbox"
                          checked={selectedEmployees.has(emp.id)}
                          onChange={() => toggleEmployee(emp.id)}
                        />
                      </td>
                      <td style={{ padding: '8px 4px' }}>{emp.employee_id}</td>
                      <td style={{ padding: '8px 4px' }}>
                        {emp.first_name} {emp.last_name}
                      </td>
                      <td style={{ padding: '8px 4px' }}>
                        {emp.department_name || emp.department?.name || '-'}
                      </td>
                      <td style={{ padding: '8px 4px' }}>
                        {emp.basic_salary ? `K${Number(emp.basic_salary).toLocaleString()}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta.totalPages > 1 && (
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
                <Pagination 
                  page={meta.page} 
                  totalPages={meta.totalPages} 
                  onPageChange={setPage} 
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 24 }}>
            <button 
              type="button" 
              className="button" 
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="button button-primary"
              disabled={isSubmitting || selectedEmployees.size === 0}
            >
              {isSubmitting ? 'Assigning...' : `Assign to ${selectedEmployees.size} Employee(s)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AllowanceDeductionManagement() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  
  const [activeTab, setActiveTab] = React.useState('allowances');
  const [typeModalData, setTypeModalData] = React.useState(null);
  const [assignmentModal, setAssignmentModal] = React.useState(null);

  const canManage = hasRole(['admin', 'hr_manager']);
  
  const allowancesQuery = useQuery(['allowance-types'], listAllowanceTypes);
  const deductionsQuery = useQuery(['deduction-types'], listDeductionTypes);

  const deleteAllowanceMutation = useMutation(deleteAllowanceType, {
    onSuccess: () => {
      notify.success('Allowance type deleted');
      queryClient.invalidateQueries(['allowance-types']);
    },
    onError: (error) => {
      notify.error('Failed to delete: ' + (error?.response?.data?.message || error.message));
    }
  });

  const deleteDeductionMutation = useMutation(deleteDeductionType, {
    onSuccess: () => {
      notify.success('Deduction type deleted');
      queryClient.invalidateQueries(['deduction-types']);
    },
    onError: (error) => {
      notify.error('Failed to delete: ' + (error?.response?.data?.message || error.message));
    }
  });

  const handleDelete = async (item, isDeduction) => {
    const confirmed = await confirm({
      title: `Delete ${isDeduction ? 'Deduction' : 'Allowance'} Type`,
      message: `Are you sure you want to delete "${item.name}"? This will remove all employee assignments.`,
      confirmText: 'Delete'
    });

    if (confirmed) {
      if (isDeduction) {
        deleteDeductionMutation.mutate(item.id);
      } else {
        deleteAllowanceMutation.mutate(item.id);
      }
    }
  };

  if (!canManage) {
    return (
      <div className="card">
        <h2>Allowances & Deductions</h2>
        <div style={{ opacity: 0.7, padding: 40, textAlign: 'center' }}>
          You don't have permission to manage allowances and deductions.
        </div>
      </div>
    );
  }

  const allowances = allowancesQuery.data || [];
  const deductions = deductionsQuery.data || [];

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Allowances & Deductions</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="button" onClick={() => queryClient.invalidateQueries()}>
            Refresh
          </button>
          <button 
            type="button" 
            className="button button-primary" 
            onClick={() => setTypeModalData({ isDeduction: activeTab === 'deductions' })}
          >
            New {activeTab === 'deductions' ? 'Deduction' : 'Allowance'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid #2b3759' }}>
        <button
          type="button"
          className={`button ${activeTab === 'allowances' ? 'button-primary' : 'button-secondary'}`}
          onClick={() => setActiveTab('allowances')}
          style={{ borderRadius: '6px 6px 0 0' }}
        >
          Allowances ({allowances.length})
        </button>
        <button
          type="button"
          className={`button ${activeTab === 'deductions' ? 'button-primary' : 'button-secondary'}`}
          onClick={() => setActiveTab('deductions')}
          style={{ borderRadius: '6px 6px 0 0' }}
        >
          Deductions ({deductions.length})
        </button>
      </div>

      {activeTab === 'allowances' && (
        <div>
          {allowancesQuery.isLoading ? (
            <div style={{ display: 'grid', gap: 12 }}>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} style={{ padding: 16, border: '1px solid #2b3759', borderRadius: 8 }}>
                  <Skeleton height={20} width={200} style={{ marginBottom: 8 }} />
                  <Skeleton height={14} width="100%" style={{ marginBottom: 4 }} />
                  <Skeleton height={14} width={300} />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {allowances.map((allowance) => (
                <div key={allowance.id} style={{
                  border: '1px solid #2b3759',
                  borderRadius: 8,
                  padding: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>
                        {allowance.name}
                      </div>
                      <span style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 10,
                        background: allowance.is_active ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: allowance.is_active ? '#22c55e' : '#ef4444'
                      }}>
                        {allowance.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                      {allowance.is_taxable && (
                        <span style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          borderRadius: 10,
                          background: 'rgba(251, 191, 36, 0.2)',
                          color: '#fbbf24'
                        }}>
                          TAXABLE
                        </span>
                      )}
                    </div>
                    {allowance.description && (
                      <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 4 }}>
                        {allowance.description}
                      </div>
                    )}
                    <div style={{ fontSize: 12, opacity: 0.6 }}>
                      {allowance.calculation_method} • Default: {allowance.default_amount ? 
                        (allowance.calculation_method === 'percentage' ? `${allowance.default_amount}%` : `K${Number(allowance.default_amount).toLocaleString()}`) : 
                        'Not set'
                      }
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setAssignmentModal({ type: allowance, isDeduction: false })}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                    >
                      Assign
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setTypeModalData({ ...allowance, isDeduction: false })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={() => handleDelete(allowance, false)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'deductions' && (
        <div>
          {deductionsQuery.isLoading ? (
            <div style={{ display: 'grid', gap: 12 }}>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} style={{ padding: 16, border: '1px solid #2b3759', borderRadius: 8 }}>
                  <Skeleton height={20} width={200} style={{ marginBottom: 8 }} />
                  <Skeleton height={14} width="100%" style={{ marginBottom: 4 }} />
                  <Skeleton height={14} width={300} />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {deductions.map((deduction) => (
                <div key={deduction.id} style={{
                  border: '1px solid #2b3759',
                  borderRadius: 8,
                  padding: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>
                        {deduction.name}
                      </div>
                      <span style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 10,
                        background: deduction.is_active ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: deduction.is_active ? '#22c55e' : '#ef4444'
                      }}>
                        {deduction.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                      {deduction.is_taxable && (
                        <span style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          borderRadius: 10,
                          background: 'rgba(251, 191, 36, 0.2)',
                          color: '#fbbf24'
                        }}>
                          TAX BENEFIT
                        </span>
                      )}
                    </div>
                    {deduction.description && (
                      <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 4 }}>
                        {deduction.description}
                      </div>
                    )}
                    <div style={{ fontSize: 12, opacity: 0.6 }}>
                      {deduction.calculation_method} • Default: {deduction.default_amount ? 
                        (deduction.calculation_method === 'percentage' ? `${deduction.default_amount}%` : `K${Number(deduction.default_amount).toLocaleString()}`) : 
                        'Not set'
                      }
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setAssignmentModal({ type: deduction, isDeduction: true })}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                    >
                      Assign
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setTypeModalData({ ...deduction, isDeduction: true })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={() => handleDelete(deduction, true)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {typeModalData && (
        <AllowanceTypeForm
          type={typeModalData.isDeduction !== undefined ? (typeModalData.isDeduction ? typeModalData : typeModalData) : typeModalData}
          isDeduction={typeModalData.isDeduction}
          onClose={() => setTypeModalData(null)}
          onSaved={() => {
            if (typeModalData.isDeduction) {
              queryClient.invalidateQueries(['deduction-types']);
            } else {
              queryClient.invalidateQueries(['allowance-types']);
            }
          }}
        />
      )}

      {assignmentModal && (
        <EmployeeAssignmentModal
          type={assignmentModal.type}
          isDeduction={assignmentModal.isDeduction}
          onClose={() => setAssignmentModal(null)}
        />
      )}
    </div>
  );
}
