import React from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';
import Skeleton from '../../components/Skeleton';
import { 
  listRoles, 
  createRole, 
  updateRole, 
  deleteRole,
  listPermissions, 
  getRolePermissions, 
  updateRolePermissions,
  listUsers,
  getUserEffectivePermissions
} from './api';

function PermissionMatrix({ permissions, rolePermissions, onTogglePermission, readOnly = false }) {
  const groupedPermissions = permissions.reduce((acc, perm) => {
    const category = perm.category || 'General';
    if (!acc[category]) acc[category] = [];
    acc[category].push(perm);
    return acc;
  }, {});

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {Object.entries(groupedPermissions).map(([category, perms]) => (
        <div key={category} style={{
          border: '1px solid #2b3759',
          borderRadius: 8,
          overflow: 'hidden'
        }}>
          <div style={{
            background: 'rgba(52, 152, 219, 0.1)',
            padding: '12px 16px',
            fontWeight: 600,
            borderBottom: '1px solid #2b3759'
          }}>
            {category}
          </div>
          <div style={{ padding: 12 }}>
            <div style={{ display: 'grid', gap: 8 }}>
              {perms.map((permission) => {
                const isGranted = rolePermissions.includes(permission.name);
                return (
                  <label
                    key={permission.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      cursor: readOnly ? 'default' : 'pointer',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: isGranted ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid transparent',
                      background: isGranted ? 'rgba(34, 197, 94, 0.05)' : 'transparent',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isGranted}
                      onChange={() => !readOnly && onTogglePermission(permission.name)}
                      disabled={readOnly}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>
                        {permission.display_name || permission.name}
                      </div>
                      {permission.description && (
                        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>
                          {permission.description}
                        </div>
                      )}
                    </div>
                    {permission.is_dangerous && (
                      <span style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 10,
                        background: 'rgba(239, 68, 68, 0.2)',
                        color: '#ef4444'
                      }}>
                        CRITICAL
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function RoleEditModal({ role, onClose, onSaved }) {
  const [formData, setFormData] = React.useState({
    name: role?.name || '',
    display_name: role?.display_name || '',
    description: role?.description || '',
    is_system_role: role?.is_system_role || false
  });
  const [rolePermissions, setRolePermissions] = React.useState([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const queryClient = useQueryClient();
  const permissionsQuery = useQuery(['permissions'], listPermissions);

  React.useEffect(() => {
    if (role?.id) {
      getRolePermissions(role.id).then((perms) => {
        setRolePermissions(perms.map(p => p.name));
      }).catch(console.error);
    }
  }, [role?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      notify.warning('Role name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      let savedRole;
      if (role?.id) {
        savedRole = await updateRole(role.id, formData);
      } else {
        savedRole = await createRole(formData);
      }

      // Update role permissions
      await updateRolePermissions(savedRole.id || role.id, { permissions: rolePermissions });

      notify.success(`Role ${role?.id ? 'updated' : 'created'} successfully`);
      queryClient.invalidateQueries(['roles']);
      onSaved();
      onClose();
    } catch (error) {
      notify.error(`Failed to ${role?.id ? 'update' : 'create'} role: ` + (error?.response?.data?.message || error.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const togglePermission = (permissionName) => {
    setRolePermissions(prev => {
      if (prev.includes(permissionName)) {
        return prev.filter(p => p !== permissionName);
      } else {
        return [...prev, permissionName];
      }
    });
  };

  const permissions = permissionsQuery.data || [];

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
          <h3 style={{ margin: 0 }}>{role?.id ? 'Edit Role' : 'Create New Role'}</h3>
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
          <div style={{ display: 'grid', gap: 16, marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                  Role Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. payroll_manager"
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                  disabled={formData.is_system_role}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                  Display Name
                </label>
                <input
                  type="text"
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  placeholder="e.g. Payroll Manager"
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #2b3759',
                    background: '#0f1730',
                    color: 'white'
                  }}
                />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                placeholder="Describe what this role is for..."
                style={{
                  width: '100%',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid #2b3759',
                  background: '#0f1730',
                  color: 'white',
                  resize: 'vertical'
                }}
              />
            </div>
            
            {formData.is_system_role && (
              <div style={{ 
                padding: 12, 
                background: 'rgba(239, 68, 68, 0.1)', 
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: 8,
                fontSize: 13
              }}>
                ⚠️ This is a system role. Some fields cannot be modified.
              </div>
            )}
          </div>

          <div style={{ marginBottom: 24 }}>
            <h4 style={{ margin: '0 0 16px 0' }}>Permissions</h4>
            {permissionsQuery.isLoading ? (
              <div>Loading permissions...</div>
            ) : (
              <PermissionMatrix
                permissions={permissions}
                rolePermissions={rolePermissions}
                onTogglePermission={togglePermission}
                readOnly={formData.is_system_role}
              />
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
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
              {isSubmitting ? 'Saving...' : (role?.id ? 'Update Role' : 'Create Role')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UserEffectivePermissionsModal({ user, onClose }) {
  const [permissions, setPermissions] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (user?.id) {
      getUserEffectivePermissions(user.id)
        .then(setPermissions)
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [user?.id]);

  if (!user) return null;

  const groupedPermissions = permissions.reduce((acc, perm) => {
    const category = perm.category || 'General';
    if (!acc[category]) acc[category] = [];
    acc[category].push(perm);
    return acc;
  }, {});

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
        maxWidth: 600,
        width: '90%',
        maxHeight: '80vh',
        overflow: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Effective Permissions</h3>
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

        <div style={{ marginBottom: 16, fontSize: 14, opacity: 0.8 }}>
          <strong>User:</strong> {user.first_name} {user.last_name} ({user.email})
          <br />
          <strong>Role:</strong> {user.role}
        </div>

        {loading ? (
          <div>Loading effective permissions...</div>
        ) : permissions.length === 0 ? (
          <div style={{ textAlign: 'center', opacity: 0.6, padding: 40 }}>
            No permissions granted to this user
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {Object.entries(groupedPermissions).map(([category, perms]) => (
              <div key={category} style={{
                border: '1px solid #2b3759',
                borderRadius: 8,
                overflow: 'hidden'
              }}>
                <div style={{
                  background: 'rgba(52, 152, 219, 0.1)',
                  padding: '8px 12px',
                  fontWeight: 600,
                  fontSize: 14,
                  borderBottom: '1px solid #2b3759'
                }}>
                  {category} ({perms.length})
                </div>
                <div style={{ padding: 8 }}>
                  {perms.map((permission) => (
                    <div key={permission.id} style={{
                      padding: '6px 8px',
                      borderRadius: 4,
                      fontSize: 13,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4
                    }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>
                          {permission.display_name || permission.name}
                        </div>
                        {permission.description && (
                          <div style={{ opacity: 0.7, fontSize: 12 }}>
                            {permission.description}
                          </div>
                        )}
                      </div>
                      <span style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 10,
                        background: 'rgba(34, 197, 94, 0.2)',
                        color: '#22c55e'
                      }}>
                        ✓ GRANTED
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function RolePermissionManagement() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  
  const [activeTab, setActiveTab] = React.useState('roles');
  const [roleModalData, setRoleModalData] = React.useState(null);
  const [permissionsModalUser, setPermissionsModalUser] = React.useState(null);

  const isAdmin = hasRole(['admin']);
  
  const rolesQuery = useQuery(['roles'], listRoles);
  const permissionsQuery = useQuery(['permissions'], listPermissions);
  const usersQuery = useQuery(['users'], () => listUsers({ pageSize: 100 }));

  const deleteRoleMutation = useMutation(deleteRole, {
    onSuccess: () => {
      notify.success('Role deleted successfully');
      queryClient.invalidateQueries(['roles']);
    },
    onError: (error) => {
      notify.error('Failed to delete role: ' + (error?.response?.data?.message || error.message));
    }
  });

  const handleDeleteRole = async (role) => {
    if (role.is_system_role) {
      notify.error('Cannot delete system roles');
      return;
    }

    const confirmed = await confirm({
      title: 'Delete Role',
      message: `Are you sure you want to delete the role "${role.display_name || role.name}"? This action cannot be undone.`,
      confirmText: 'Delete'
    });

    if (confirmed) {
      deleteRoleMutation.mutate(role.id);
    }
  };

  if (!isAdmin) {
    return (
      <div className="card">
        <h2>Role & Permission Management</h2>
        <div style={{ opacity: 0.7, padding: 40, textAlign: 'center' }}>
          You don't have permission to manage roles and permissions.
        </div>
      </div>
    );
  }

  const roles = rolesQuery.data || [];
  const permissions = permissionsQuery.data || [];
  const users = usersQuery.data?.data || usersQuery.data?.results || [];

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Role & Permission Management</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="button" onClick={() => queryClient.invalidateQueries()}>
            Refresh
          </button>
          {activeTab === 'roles' && (
            <button 
              type="button" 
              className="button button-primary" 
              onClick={() => setRoleModalData({})}
            >
              New Role
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid #2b3759' }}>
        <button
          type="button"
          className={`button ${activeTab === 'roles' ? 'button-primary' : 'button-secondary'}`}
          onClick={() => setActiveTab('roles')}
          style={{ borderRadius: '6px 6px 0 0' }}
        >
          Roles ({roles.length})
        </button>
        <button
          type="button"
          className={`button ${activeTab === 'permissions' ? 'button-primary' : 'button-secondary'}`}
          onClick={() => setActiveTab('permissions')}
          style={{ borderRadius: '6px 6px 0 0' }}
        >
          All Permissions ({permissions.length})
        </button>
        <button
          type="button"
          className={`button ${activeTab === 'users' ? 'button-primary' : 'button-secondary'}`}
          onClick={() => setActiveTab('users')}
          style={{ borderRadius: '6px 6px 0 0' }}
        >
          User Assignments ({users.length})
        </button>
      </div>

      {activeTab === 'roles' && (
        <div>
          {rolesQuery.isLoading ? (
            <div>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} style={{ marginBottom: 16, padding: 16, border: '1px solid #2b3759', borderRadius: 8 }}>
                  <Skeleton height={20} width={200} style={{ marginBottom: 8 }} />
                  <Skeleton height={14} width="100%" style={{ marginBottom: 4 }} />
                  <Skeleton height={14} width={300} />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {roles.map((role) => (
                <div key={role.id} style={{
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
                        {role.display_name || role.name}
                      </div>
                      {role.is_system_role && (
                        <span style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          borderRadius: 10,
                          background: 'rgba(168, 85, 247, 0.2)',
                          color: '#a855f7'
                        }}>
                          SYSTEM
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 4 }}>
                      Code: <code>{role.name}</code>
                    </div>
                    {role.description && (
                      <div style={{ fontSize: 13, opacity: 0.7 }}>
                        {role.description}
                      </div>
                    )}
                    <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>
                      {role.user_count || 0} users • {role.permission_count || 0} permissions
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setRoleModalData(role)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={() => handleDeleteRole(role)}
                      disabled={role.is_system_role || deleteRoleMutation.isLoading}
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

      {activeTab === 'permissions' && (
        <div>
          {permissionsQuery.isLoading ? (
            <div>Loading permissions...</div>
          ) : (
            <PermissionMatrix
              permissions={permissions}
              rolePermissions={[]} // Show all unchecked for overview
              onTogglePermission={() => {}} // Read-only in this view
              readOnly={true}
            />
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div>
          {usersQuery.isLoading ? (
            <div>
              <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                    <th style={{ padding: '8px 4px' }}>User</th>
                    <th style={{ padding: '8px 4px' }}>Role</th>
                    <th style={{ padding: '8px 4px' }}>Status</th>
                    <th style={{ padding: '8px 4px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={200} /></td>
                      <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={100} /></td>
                      <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={80} /></td>
                      <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={120} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                  <th style={{ padding: '8px 4px' }}>User</th>
                  <th style={{ padding: '8px 4px' }}>Role</th>
                  <th style={{ padding: '8px 4px' }}>Status</th>
                  <th style={{ padding: '8px 4px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td style={{ padding: '10px 4px' }}>
                      <div style={{ fontWeight: 500 }}>
                        {user.first_name} {user.last_name}
                      </div>
                      <div style={{ fontSize: 13, opacity: 0.7 }}>
                        {user.email}
                      </div>
                    </td>
                    <td style={{ padding: '10px 4px' }}>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: 12,
                        fontSize: 12,
                        background: 'rgba(52, 152, 219, 0.2)',
                        color: 'var(--color-primary)'
                      }}>
                        {user.role}
                      </span>
                    </td>
                    <td style={{ padding: '10px 4px' }}>
                      <span style={{
                        padding: '2px 6px',
                        borderRadius: 10,
                        fontSize: 11,
                        background: user.status === 'active' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: user.status === 'active' ? '#22c55e' : '#ef4444'
                      }}>
                        {user.status?.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '10px 4px' }}>
                      <button
                        type="button"
                        className="button"
                        onClick={() => setPermissionsModalUser(user)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        View Permissions
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {roleModalData && (
        <RoleEditModal
          role={roleModalData.id ? roleModalData : null}
          onClose={() => setRoleModalData(null)}
          onSaved={() => queryClient.invalidateQueries(['roles'])}
        />
      )}

      {permissionsModalUser && (
        <UserEffectivePermissionsModal
          user={permissionsModalUser}
          onClose={() => setPermissionsModalUser(null)}
        />
      )}
    </div>
  );
}
