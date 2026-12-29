import React, { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatDate } from '../utils/format';

const STATUS_OPTIONS = ['Pending', 'In Progress', 'Completed'];
const FILTER_OPTIONS = ['All', ...STATUS_OPTIONS];

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getSelectClass(status) {
  if (status === 'Completed') return 'status-select status-select-completed';
  if (status === 'In Progress') return 'status-select status-select-in-progress';
  return 'status-select status-select-pending';
}

export default function ActionsPage({ user }) {
  const canAdd = user?.role === 'hod' || user?.role === 'tutor';

  const [students, setStudents] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('All');

  // Form state
  const [title, setTitle] = useState('');
  const [studentId, setStudentId] = useState('');
  const [dueDate, setDueDate] = useState(getTodayDate());
  const [status, setStatus] = useState('Pending');

  async function fetchData() {
    if (!isSupabaseConfigured || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [studentsRes, actionsRes] = await Promise.all([
        supabase.from('students').select('*').order('name'),
        supabase
          .from('action_items')
          .select('*, students(name, register_number)')
          .order('due_date', { ascending: true }),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (actionsRes.error) throw actionsRes.error;

      const studentList = studentsRes.data || [];
      setStudents(studentList);
      setActions(actionsRes.data || []);

      if (!studentId && studentList.length > 0) {
        setStudentId(studentList[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load action items from Supabase.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  async function handleAddAction(event) {
    event.preventDefault();
    if (!canAdd) {
      setError('Only Tutors and HoD can add action items.');
      return;
    }

    if (!isSupabaseConfigured || !user?.id) {
      setError('Please sign in with a configured Supabase account.');
      return;
    }

    if (!title.trim() || !studentId || !dueDate) {
      setError('Please fill in the action item, student, and due date.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      // Set assigned_by to authenticated user's ID to match schema_secure.sql RLS
      const { error: insertError } = await supabase.from('action_items').insert([
        {
          title: title.trim(),
          student_id: studentId,
          due_date: dueDate,
          status,
          assigned_by: user.id,
        },
      ]);

      if (insertError) throw insertError;

      setTitle('');
      setDueDate(getTodayDate());
      setStatus('Pending');
      setMessage('Action item added and saved to Supabase.');
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to add action item.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(actionId, newStatus) {
    setUpdatingId(actionId);
    setError('');
    setMessage('');

    try {
      const { error: updateError } = await supabase
        .from('action_items')
        .update({ status: newStatus })
        .eq('id', actionId);

      if (updateError) throw updateError;

      setActions((prev) =>
        prev.map((item) =>
          item.id === actionId ? { ...item, status: newStatus } : item
        )
      );
      setMessage('Action status updated in Supabase.');
    } catch (err) {
      setError(err.message || 'Failed to update action status.');
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredActions =
    filter === 'All'
      ? actions
      : actions.filter((item) => item.status === filter);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Action Tracker</h1>
          <p className="page-subtitle">
            {canAdd
              ? 'Assign follow-up tasks, set due dates, and update status in the '
              : 'Track and update the status of your assigned tasks in the '}
            <code>action_items</code> table.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      {/* Add Action Item Form (Tutor & HoD only) */}
      {canAdd && (
        <div className="card">
          <div className="card-header">
            <h2>Add Action Item</h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleAddAction}>
              <div className="form-grid">
                <div className="form-group form-group-full">
                  <label htmlFor="action-title" className="form-label">
                    Action Item
                  </label>
                  <input
                    id="action-title"
                    type="text"
                    className="form-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Submit updated resume to placement cell"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="action-student" className="form-label">
                    Assign to Student
                  </label>
                  <select
                    id="action-student"
                    className="form-select"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    required
                    disabled={students.length === 0}
                  >
                    {students.length === 0 ? (
                      <option value="">No permitted students available</option>
                    ) : (
                      students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.register_number})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="action-due-date" className="form-label">
                    Due Date
                  </label>
                  <input
                    id="action-due-date"
                    type="date"
                    className="form-input"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="action-status" className="form-label">
                    Initial Status
                  </label>
                  <select
                    id="action-status"
                    className="form-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !isSupabaseConfigured || students.length === 0}
                >
                  {saving ? 'Adding...' : 'Add Action Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Items List */}
      <div className="card">
        <div className="card-header">
          <h2>Action Items ({filteredActions.length})</h2>
          <div className="filter-tabs" role="tablist" aria-label="Filter action status">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                className={`filter-tab ${filter === opt ? 'filter-tab-active' : ''}`}
                onClick={() => setFilter(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading action items...</div>
        ) : filteredActions.length === 0 ? (
          <div className="empty-state">
            {actions.length === 0
              ? canAdd
                ? 'No action items found yet. Add one above.'
                : 'No action items are assigned to you yet.'
              : `No action items with status "${filter}".`}
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action Item</th>
                  <th>Assigned Student</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredActions.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-primary">{item.title}</td>
                    <td>
                      <div>{item.students?.name || 'Unknown'}</div>
                      <div className="cell-muted">
                        {item.students?.register_number || ''}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDate(item.due_date)}
                    </td>
                    <td>
                      <select
                        className={getSelectClass(item.status)}
                        value={item.status}
                        disabled={updatingId === item.id}
                        aria-label={`Status for ${item.title}`}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value)
                        }
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
