import api from '../../lib/api/client';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'false') === 'true';

// Role management
export async function listRoles() {
  if (USE_MOCKS) {
    return [
      {
        id: 1,
        name: 'admin',
        display_name: 'Administrator',
        description: 'Full system access and management capabilities',
        is_system_role: true,
        user_count: 2,
        permission_count: 45,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 2,
        name: 'hr_manager',
        display_name: 'HR Manager',
        description: 'Human resources management and employee oversight',
        is_system_role: true,
        user_count: 3,
        permission_count: 28,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 3,
        name: 'payroll_officer',
        display_name: 'Payroll Officer',
        description: 'Payroll processing and management',
        is_system_role: false,
        user_count: 2,
        permission_count: 15,
        created_at: '2024-02-01T14:30:00Z'
      },
      {
        id: 4,
        name: 'supervisor',
        display_name: 'Supervisor',
        description: 'Team supervision and basic reporting',
        is_system_role: false,
        user_count: 8,
        permission_count: 8,
        created_at: '2024-02-15T09:15:00Z'
      },
      {
        id: 5,
        name: 'employee',
        display_name: 'Employee',
        description: 'Basic employee access to personal information',
        is_system_role: true,
        user_count: 45,
        permission_count: 5,
        created_at: '2024-01-15T10:00:00Z'
      }
    ];
  }
  
  const resp = await api.get('/roles');
  return resp.data?.data || resp.data || [];
}

export async function createRole(roleData) {
  if (USE_MOCKS) {
    return {
      id: Date.now(),
      ...roleData,
      is_system_role: false,
      user_count: 0,
      permission_count: 0,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post('/roles', roleData);
  return resp.data?.data || resp.data;
}

export async function updateRole(roleId, roleData) {
  if (USE_MOCKS) {
    return { id: roleId, ...roleData };
  }
  
  const resp = await api.put(`/roles/${roleId}`, roleData);
  return resp.data?.data || resp.data;
}

export async function deleteRole(roleId) {
  if (USE_MOCKS) {
    return { id: roleId, deleted: true };
  }
  
  const resp = await api.delete(`/roles/${roleId}`);
  return resp.data?.data || resp.data;
}

// Permission management
export async function listPermissions() {
  if (USE_MOCKS) {
    return [
      // User Management
      {
        id: 1,
        name: 'users.view',
        display_name: 'View Users',
        description: 'View user profiles and information',
        category: 'User Management',
        is_dangerous: false
      },
      {
        id: 2,
        name: 'users.create',
        display_name: 'Create Users',
        description: 'Create new user accounts',
        category: 'User Management',
        is_dangerous: false
      },
      {
        id: 3,
        name: 'users.edit',
        display_name: 'Edit Users',
        description: 'Modify user profiles and settings',
        category: 'User Management',
        is_dangerous: false
      },
      {
        id: 4,
        name: 'users.delete',
        display_name: 'Delete Users',
        description: 'Remove user accounts from the system',
        category: 'User Management',
        is_dangerous: true
      },
      // Employee Management
      {
        id: 5,
        name: 'employees.view',
        display_name: 'View Employees',
        description: 'Access employee records and information',
        category: 'Employee Management',
        is_dangerous: false
      },
      {
        id: 6,
        name: 'employees.create',
        display_name: 'Create Employees',
        description: 'Add new employee records',
        category: 'Employee Management',
        is_dangerous: false
      },
      {
        id: 7,
        name: 'employees.edit',
        display_name: 'Edit Employees',
        description: 'Modify employee information and details',
        category: 'Employee Management',
        is_dangerous: false
      },
      {
        id: 8,
        name: 'employees.delete',
        display_name: 'Delete Employees',
        description: 'Remove employee records',
        category: 'Employee Management',
        is_dangerous: true
      },
      // Payroll Management
      {
        id: 9,
        name: 'payroll.view',
        display_name: 'View Payroll',
        description: 'Access payroll information and reports',
        category: 'Payroll Management',
        is_dangerous: false
      },
      {
        id: 10,
        name: 'payroll.process',
        display_name: 'Process Payroll',
        description: 'Run payroll calculations and processing',
        category: 'Payroll Management',
        is_dangerous: false
      },
      {
        id: 11,
        name: 'payroll.approve',
        display_name: 'Approve Payroll',
        description: 'Approve processed payroll runs',
        category: 'Payroll Management',
        is_dangerous: false
      },
      {
        id: 12,
        name: 'payroll.finalize',
        display_name: 'Finalize Payroll',
        description: 'Finalize payroll runs (irreversible)',
        category: 'Payroll Management',
        is_dangerous: true
      },
      // Financial Data
      {
        id: 13,
        name: 'financial.view',
        display_name: 'View Financial Data',
        description: 'Access financial reports and salary information',
        category: 'Financial Data',
        is_dangerous: false
      },
      {
        id: 14,
        name: 'financial.export',
        display_name: 'Export Financial Data',
        description: 'Export financial and payroll data',
        category: 'Financial Data',
        is_dangerous: false
      },
      // System Administration
      {
        id: 15,
        name: 'admin.system_settings',
        display_name: 'System Settings',
        description: 'Modify system configuration and settings',
        category: 'System Administration',
        is_dangerous: true
      },
      {
        id: 16,
        name: 'admin.audit_logs',
        display_name: 'Audit Logs',
        description: 'View system audit logs and user activity',
        category: 'System Administration',
        is_dangerous: false
      },
      {
        id: 17,
        name: 'admin.backup_restore',
        display_name: 'Backup & Restore',
        description: 'Perform system backup and restore operations',
        category: 'System Administration',
        is_dangerous: true
      },
      // Role Management
      {
        id: 18,
        name: 'roles.view',
        display_name: 'View Roles',
        description: 'View role definitions and permissions',
        category: 'Role Management',
        is_dangerous: false
      },
      {
        id: 19,
        name: 'roles.create',
        display_name: 'Create Roles',
        description: 'Create new user roles',
        category: 'Role Management',
        is_dangerous: false
      },
      {
        id: 20,
        name: 'roles.edit',
        display_name: 'Edit Roles',
        description: 'Modify role permissions and settings',
        category: 'Role Management',
        is_dangerous: true
      },
      {
        id: 21,
        name: 'roles.delete',
        display_name: 'Delete Roles',
        description: 'Remove user roles from the system',
        category: 'Role Management',
        is_dangerous: true
      }
    ];
  }
  
  const resp = await api.get('/permissions');
  return resp.data?.data || resp.data || [];
}

export async function getRolePermissions(roleId) {
  if (USE_MOCKS) {
    // Mock different permission sets based on role ID
    const permissionSets = {
      1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], // admin - all
      2: [1, 5, 6, 7, 8, 9, 10, 11, 13, 16, 18], // hr_manager
      3: [5, 9, 10, 11, 13, 14], // payroll_officer
      4: [1, 5, 9, 13], // supervisor
      5: [5, 9] // employee
    };
    
    const permissionIds = permissionSets[roleId] || [];
    const allPermissions = await listPermissions();
    return allPermissions.filter(p => permissionIds.includes(p.id));
  }
  
  const resp = await api.get(`/roles/${roleId}/permissions`);
  return resp.data?.data || resp.data || [];
}

export async function updateRolePermissions(roleId, { permissions }) {
  if (USE_MOCKS) {
    return { roleId, permissions, updated: true };
  }
  
  const resp = await api.put(`/roles/${roleId}/permissions`, { permissions });
  return resp.data?.data || resp.data;
}

// User management (simplified version for role assignment)
export async function listUsers(params = {}) {
  if (USE_MOCKS) {
    return {
      results: [
        {
          id: 1,
          email: 'admin@company.com',
          first_name: 'System',
          last_name: 'Administrator',
          role: 'admin',
          status: 'active'
        },
        {
          id: 2,
          email: 'hr.manager@company.com',
          first_name: 'Jane',
          last_name: 'Smith',
          role: 'hr_manager',
          status: 'active'
        },
        {
          id: 3,
          email: 'payroll@company.com',
          first_name: 'Bob',
          last_name: 'Johnson',
          role: 'payroll_officer',
          status: 'active'
        },
        {
          id: 4,
          email: 'supervisor1@company.com',
          first_name: 'Alice',
          last_name: 'Brown',
          role: 'supervisor',
          status: 'active'
        },
        {
          id: 5,
          email: 'employee1@company.com',
          first_name: 'John',
          last_name: 'Doe',
          role: 'employee',
          status: 'active'
        },
        {
          id: 6,
          email: 'employee2@company.com',
          first_name: 'Sarah',
          last_name: 'Wilson',
          role: 'employee',
          status: 'disabled'
        }
      ],
      total: 6,
      page: 1,
      totalPages: 1
    };
  }
  
  const resp = await api.get('/users', { params });
  return resp.data?.data || resp.data;
}

export async function getUserEffectivePermissions(userId) {
  if (USE_MOCKS) {
    // Mock based on user ID - get user role then get role permissions
    const users = await listUsers();
    const user = users.results?.find(u => u.id === userId);
    if (!user) return [];
    
    const roles = await listRoles();
    const userRole = roles.find(r => r.name === user.role);
    if (!userRole) return [];
    
    return await getRolePermissions(userRole.id);
  }
  
  const resp = await api.get(`/users/${userId}/effective-permissions`);
  return resp.data?.data || resp.data || [];
}

// Additional helper functions
export async function getPermissionsByCategory() {
  const permissions = await listPermissions();
  return permissions.reduce((acc, perm) => {
    const category = perm.category || 'General';
    if (!acc[category]) acc[category] = [];
    acc[category].push(perm);
    return acc;
  }, {});
}

export async function getUsersWithRole(roleName) {
  if (USE_MOCKS) {
    const users = await listUsers();
    return users.results?.filter(u => u.role === roleName) || [];
  }
  
  const resp = await api.get('/users', { params: { role: roleName } });
  return resp.data?.data?.results || resp.data?.results || [];
}

export async function getRoleHierarchy() {
  if (USE_MOCKS) {
    return {
      admin: { level: 5, inherits: [] },
      hr_manager: { level: 4, inherits: ['supervisor'] },
      payroll_officer: { level: 3, inherits: ['employee'] },
      supervisor: { level: 2, inherits: ['employee'] },
      employee: { level: 1, inherits: [] }
    };
  }
  
  const resp = await api.get('/roles/hierarchy');
  return resp.data?.data || resp.data || {};
}
