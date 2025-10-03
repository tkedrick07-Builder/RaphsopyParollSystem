import React from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';
import Skeleton from '../../components/Skeleton';
import Pagination from '../../components/Pagination';
import { 
  listPendingApprovals, 
  bulkApproveItems, 
  bulkRejectItems,
  addApprovalComment,
  getApprovalHistory,
  getAuditEvents
} from './api';

function ApprovalCommentModal({ item, onClose, onCommentAdded }) {
  const [comment, setComment] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { user } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      notify.warning('Comment cannot be empty');
      return;
    }

    setIsSubmitting(true);
    try {
      await addApprovalComment(item.id, { 
        comment: comment.trim(),
        item_type: item.item_type 
      });
      notify.success('Comment added');
      setComment('');
      onCommentAdded();
      onClose();
    } catch (error) {
      notify.error('Failed to add comment: ' + (error?.response?.data?.message || error.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!item) return null;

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
          <h3 style={{ margin: 0 }}>Add Comment</h3>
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
          <strong>Item:</strong> {item.title || `${item.item_type} #${item.id}`}
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>
              Comment
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              style={{
                width: '100%',
                padding: 12,
                borderRadius: 8,
                border: '1px solid #2b3759',
                background: '#0f1730',
                color: 'white',
                resize: 'vertical'
              }}
              placeholder="Add your comment here..."
              disabled={isSubmitting}
            />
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
              disabled={isSubmitting || !comment.trim()}
            >
              {isSubmitting ? 'Adding...' : 'Add Comment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ApprovalHistoryModal({ item, onClose }) {
  const [activeTab, setActiveTab] = React.useState('comments');
  const historyQuery = useQuery(
    ['approval-history', item?.id], 
    () => getApprovalHistory(item.id), 
    { enabled: !!item }
  );
  const auditQuery = useQuery(
    ['audit-events', item?.id], 
    () => getAuditEvents(item.id, item.item_type), 
    { enabled: !!item && activeTab === 'audit' }
  );

  if (!item) return null;

  const history = historyQuery.data || [];
  const auditEvents = auditQuery.data || [];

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
        maxWidth: 700,
        width: '90%',
        maxHeight: '80vh',
        overflow: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>History & Events</h3>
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
          <strong>Item:</strong> {item.title || `${item.item_type} #${item.id}`}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16, borderBottom: '1px solid #2b3759' }}>
          <button
            type="button"
            className={`button ${activeTab === 'comments' ? 'button-primary' : 'button-secondary'}`}
            onClick={() => setActiveTab('comments')}
            style={{ borderRadius: '6px 6px 0 0' }}
          >
            Comments ({history.length})
          </button>
          <button
            type="button"
            className={`button ${activeTab === 'audit' ? 'button-primary' : 'button-secondary'}`}
            onClick={() => setActiveTab('audit')}
            style={{ borderRadius: '6px 6px 0 0' }}
          >
            Audit Events ({auditEvents.length})
          </button>
        </div>

        <div style={{ minHeight: 200 }}>
          {activeTab === 'comments' && (
            <div>
              {historyQuery.isLoading ? (
                <div>
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} style={{ marginBottom: 16 }}>
                      <Skeleton height={14} width={120} style={{ marginBottom: 4 }} />
                      <Skeleton height={40} width="100%" />
                    </div>
                  ))}
                </div>
              ) : history.length === 0 ? (
                <div style={{ textAlign: 'center', opacity: 0.6, padding: 40 }}>
                  No comments yet
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {history.map((entry, index) => (
                    <div key={index} style={{
                      padding: 12,
                      border: '1px solid #2b3759',
                      borderRadius: 8,
                      background: 'rgba(43,55,89,0.05)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>
                          {entry.user_name || entry.user_email || 'System'}
                        </div>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>
                          {new Date(entry.created_at).toLocaleString()}
                        </div>
                      </div>
                      {entry.action && (
                        <div style={{ 
                          fontSize: 12, 
                          marginBottom: 4, 
                          opacity: 0.8,
                          color: entry.action === 'approved' ? '#22c55e' : 
                                entry.action === 'rejected' ? '#ef4444' : 
                                'var(--color-muted)'
                        }}>
                          Action: {entry.action}
                        </div>
                      )}
                      <div style={{ fontSize: 14, lineHeight: 1.4 }}>
                        {entry.comment || entry.notes || '-'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div>
              {auditQuery.isLoading ? (
                <div>
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} style={{ marginBottom: 16 }}>
                      <Skeleton height={14} width={160} style={{ marginBottom: 4 }} />
                      <Skeleton height={30} width="100%" />
                    </div>
                  ))}
                </div>
              ) : auditEvents.length === 0 ? (
                <div style={{ textAlign: 'center', opacity: 0.6, padding: 40 }}>
                  No audit events recorded
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {auditEvents.map((event, index) => (
                    <div key={index} style={{
                      padding: 10,
                      border: '1px solid #2b3759',
                      borderRadius: 6,
                      fontSize: 13
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <div style={{ fontWeight: 600 }}>
                          {event.event_type || event.action}
                        </div>
                        <div style={{ opacity: 0.7 }}>
                          {new Date(event.timestamp || event.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div style={{ opacity: 0.8 }}>
                        {event.description || event.details || JSON.stringify(event.data)}
                      </div>
                      {event.user_email && (
                        <div style={{ fontSize: 11, opacity: 0.6, marginTop: 4 }}>
                          by {event.user_email}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ApprovalWorkflow() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [page, setPage] = React.useState(1);
  const [selectedItems, setSelectedItems] = React.useState(new Set());
  const [commentModalItem, setCommentModalItem] = React.useState(null);
  const [historyModalItem, setHistoryModalItem] = React.useState(null);

  const canApprove = hasRole(['admin', 'hr_manager']);

  const { data, isLoading, refetch } = useQuery(
    ['pending-approvals', page], 
    () => listPendingApprovals({ page, pageSize: 20 }),
    { keepPreviousData: true }
  );

  const bulkApproveMutation = useMutation(bulkApproveItems, {
    onSuccess: () => {
      notify.success('Items approved successfully');
      setSelectedItems(new Set());
      queryClient.invalidateQueries(['pending-approvals']);
    },
    onError: (error) => {
      notify.error('Bulk approval failed: ' + (error?.response?.data?.message || error.message));
    }
  });

  const bulkRejectMutation = useMutation(bulkRejectItems, {
    onSuccess: () => {
      notify.success('Items rejected successfully');
      setSelectedItems(new Set());
      queryClient.invalidateQueries(['pending-approvals']);
    },
    onError: (error) => {
      notify.error('Bulk rejection failed: ' + (error?.response?.data?.message || error.message));
    }
  });

  const items = data?.results || [];
  const meta = data || { page: 1, totalPages: 1 };
  const allSelected = items.length > 0 && items.every(item => selectedItems.has(item.id));

  const toggleSelectItem = (id) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(items.map(item => item.id)));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedItems.size === 0) {
      notify.warning('No items selected');
      return;
    }

    const confirmed = await confirm({
      title: 'Approve Selected Items',
      message: `Are you sure you want to approve ${selectedItems.size} item(s)?`,
      confirmText: 'Approve'
    });

    if (confirmed) {
      bulkApproveMutation.mutate({
        item_ids: Array.from(selectedItems),
        comment: 'Bulk approved'
      });
    }
  };

  const handleBulkReject = async () => {
    if (selectedItems.size === 0) {
      notify.warning('No items selected');
      return;
    }

    const reason = prompt('Rejection reason (optional):') || '';
    const confirmed = await confirm({
      title: 'Reject Selected Items',
      message: `Are you sure you want to reject ${selectedItems.size} item(s)?`,
      confirmText: 'Reject'
    });

    if (confirmed) {
      bulkRejectMutation.mutate({
        item_ids: Array.from(selectedItems),
        reason: reason.trim() || 'Bulk rejected'
      });
    }
  };

  if (!canApprove) {
    return (
      <div className="card">
        <h2>Approval Workflow</h2>
        <div style={{ opacity: 0.7, padding: 40, textAlign: 'center' }}>
          You don't have permission to view pending approvals.
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Approval Workflow</h2>
        <button type="button" className="button" onClick={() => refetch()}>
          Refresh
        </button>
      </div>

      {selectedItems.size > 0 && (
        <div style={{
          background: 'rgba(52, 152, 219, 0.1)',
          border: '1px solid rgba(52, 152, 219, 0.3)',
          borderRadius: 8,
          padding: 12,
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>{selectedItems.size} item(s) selected</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="button button-success"
              onClick={handleBulkApprove}
              disabled={bulkApproveMutation.isLoading}
            >
              {bulkApproveMutation.isLoading ? 'Approving...' : '✓ Bulk Approve'}
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={handleBulkReject}
              disabled={bulkRejectMutation.isLoading}
            >
              {bulkRejectMutation.isLoading ? 'Rejecting...' : '✗ Bulk Reject'}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setSelectedItems(new Set())}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}></th>
                <th style={{ padding: '8px 4px' }}>Type</th>
                <th style={{ padding: '8px 4px' }}>Item</th>
                <th style={{ padding: '8px 4px' }}>Requested</th>
                <th style={{ padding: '8px 4px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={16} width={16} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={80} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={200} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={120} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={100} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, opacity: 0.7 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
          <div>No items pending approval</div>
        </div>
      ) : (
        <>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th style={{ padding: '8px 4px' }}>Type</th>
                <th style={{ padding: '8px 4px' }}>Item</th>
                <th style={{ padding: '8px 4px' }}>Requested By</th>
                <th style={{ padding: '8px 4px' }}>Submitted</th>
                <th style={{ padding: '8px 4px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ padding: '10px 4px' }}>
                    <input
                      type="checkbox"
                      checked={selectedItems.has(item.id)}
                      onChange={() => toggleSelectItem(item.id)}
                    />
                  </td>
                  <td style={{ padding: '10px 4px' }}>
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: 12,
                      fontSize: 12,
                      background: 'rgba(52, 152, 219, 0.2)',
                      color: 'var(--color-primary)'
                    }}>
                      {item.item_type}
                    </span>
                  </td>
                  <td style={{ padding: '10px 4px' }}>
                    <div style={{ fontWeight: 600 }}>
                      {item.title || `${item.item_type} #${item.id}`}
                    </div>
                    {item.description && (
                      <div style={{ fontSize: 13, opacity: 0.7, marginTop: 2 }}>
                        {item.description.substring(0, 80)}{item.description.length > 80 ? '...' : ''}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '10px 4px' }}>
                    {item.requested_by_name || item.requested_by_email || '-'}
                  </td>
                  <td style={{ padding: '10px 4px' }}>
                    <div style={{ fontSize: 13 }}>
                      {new Date(item.submitted_at || item.created_at).toLocaleDateString()}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>
                      {new Date(item.submitted_at || item.created_at).toLocaleTimeString()}
                    </div>
                  </td>
                  <td style={{ padding: '10px 4px' }}>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="button"
                        onClick={() => setCommentModalItem(item)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        title="Add comment"
                      >
                        💬
                      </button>
                      <button
                        type="button"
                        className="button"
                        onClick={() => setHistoryModalItem(item)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        title="View history"
                      >
                        📋
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Pagination 
              page={meta.page} 
              totalPages={meta.totalPages} 
              onPageChange={setPage} 
            />
          </div>
        </>
      )}

      {commentModalItem && (
        <ApprovalCommentModal
          item={commentModalItem}
          onClose={() => setCommentModalItem(null)}
          onCommentAdded={() => {
            refetch();
            if (historyModalItem?.id === commentModalItem.id) {
              queryClient.invalidateQueries(['approval-history', commentModalItem.id]);
            }
          }}
        />
      )}

      {historyModalItem && (
        <ApprovalHistoryModal
          item={historyModalItem}
          onClose={() => setHistoryModalItem(null)}
        />
      )}
    </div>
  );
}
