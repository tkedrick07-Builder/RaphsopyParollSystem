import api from '../../lib/api/client';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'false') === 'true';

export async function listPendingApprovals(params = {}) {
  if (USE_MOCKS) {
    // Mock data for development
    const mockItems = [
      {
        id: 1,
        item_type: 'payroll_run',
        title: 'Payroll Run - March 2024',
        description: 'Monthly payroll for all employees',
        requested_by_name: 'John Doe',
        requested_by_email: 'john.doe@company.com',
        submitted_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        priority: 'normal'
      },
      {
        id: 2,
        item_type: 'employee_adjustment',
        title: 'Salary Adjustment - Jane Smith',
        description: 'Annual salary increase',
        requested_by_name: 'HR Manager',
        requested_by_email: 'hr@company.com',
        submitted_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        priority: 'high'
      },
      {
        id: 3,
        item_type: 'export_profile',
        title: 'New Bank Export Profile',
        description: 'Export profile for First National Bank',
        requested_by_name: 'System Admin',
        requested_by_email: 'admin@company.com',
        submitted_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        priority: 'low'
      }
    ];
    
    return {
      results: mockItems,
      total: mockItems.length,
      page: params.page || 1,
      pageSize: params.pageSize || 20,
      totalPages: Math.ceil(mockItems.length / (params.pageSize || 20))
    };
  }
  
  const resp = await api.get('/approvals/pending', { params });
  return resp.data?.data || resp.data;
}

export async function bulkApproveItems({ item_ids, comment }) {
  if (USE_MOCKS) {
    return { approved: item_ids, comment };
  }
  
  const resp = await api.post('/approvals/bulk-approve', { item_ids, comment });
  return resp.data?.data || resp.data;
}

export async function bulkRejectItems({ item_ids, reason }) {
  if (USE_MOCKS) {
    return { rejected: item_ids, reason };
  }
  
  const resp = await api.post('/approvals/bulk-reject', { item_ids, reason });
  return resp.data?.data || resp.data;
}

export async function addApprovalComment(itemId, { comment, item_type }) {
  if (USE_MOCKS) {
    return { 
      id: Date.now(),
      item_id: itemId,
      comment,
      item_type,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post(`/approvals/${itemId}/comments`, { comment, item_type });
  return resp.data?.data || resp.data;
}

export async function getApprovalHistory(itemId) {
  if (USE_MOCKS) {
    return [
      {
        id: 1,
        user_name: 'Jane Smith',
        user_email: 'jane.smith@company.com',
        action: 'commented',
        comment: 'Please review the calculations for accuracy.',
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 2,
        user_name: 'System',
        user_email: null,
        action: 'submitted',
        comment: 'Item submitted for approval',
        created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      }
    ];
  }
  
  const resp = await api.get(`/approvals/${itemId}/history`);
  return resp.data?.data || resp.data || [];
}

export async function getAuditEvents(itemId, itemType) {
  if (USE_MOCKS) {
    return [
      {
        id: 1,
        event_type: 'item_created',
        description: `${itemType} was created`,
        user_email: 'system@company.com',
        timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        data: { item_id: itemId, item_type: itemType }
      },
      {
        id: 2,
        event_type: 'workflow_started',
        description: 'Approval workflow initiated',
        user_email: 'hr@company.com',
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        data: { workflow_status: 'pending_approval' }
      },
      {
        id: 3,
        event_type: 'status_changed',
        description: 'Status changed to pending approval',
        user_email: 'system@company.com',
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        data: { old_status: 'draft', new_status: 'pending_approval' }
      }
    ];
  }
  
  const resp = await api.get(`/audit/events`, { 
    params: { 
      item_id: itemId, 
      item_type: itemType,
      event_types: ['item_created', 'workflow_started', 'status_changed', 'approved', 'rejected']
    } 
  });
  return resp.data?.data || resp.data || [];
}

export async function approveItem(itemId, { comment }) {
  if (USE_MOCKS) {
    return { id: itemId, status: 'approved', comment };
  }
  
  const resp = await api.post(`/approvals/${itemId}/approve`, { comment });
  return resp.data?.data || resp.data;
}

export async function rejectItem(itemId, { reason }) {
  if (USE_MOCKS) {
    return { id: itemId, status: 'rejected', reason };
  }
  
  const resp = await api.post(`/approvals/${itemId}/reject`, { reason });
  return resp.data?.data || resp.data;
}

// Additional helper functions
export async function getApprovalStats() {
  if (USE_MOCKS) {
    return {
      pending: 15,
      approved_today: 8,
      rejected_today: 2,
      avg_approval_time_hours: 4.2
    };
  }
  
  const resp = await api.get('/approvals/stats');
  return resp.data?.data || resp.data;
}

export async function getMyPendingItems(params = {}) {
  if (USE_MOCKS) {
    return { results: [], total: 0, page: 1, totalPages: 1 };
  }
  
  const resp = await api.get('/approvals/my-pending', { params });
  return resp.data?.data || resp.data;
}
