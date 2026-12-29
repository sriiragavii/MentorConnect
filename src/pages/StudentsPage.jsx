import React, { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Modal from '../components/Modal';
import { formatDate, getStatusClass } from '../utils/format';

const EMPTY_FORM = {
  name: '',
  register_number: '',
  department: '',
  assigned_tutor: '',
};

export default function StudentsPage({ user }) {
  const canManage = user?.role === 'hod' || user?.role === 'tutor';

  const [students, setStudents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  // Form state for Add / Edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  // View modal state
  const [viewingStudent, setViewingStudent] = useState(null);

  async function fetchStudents() {
    if (!isSupabaseConfigured || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [studentsRes, meetingsRes, actionsRes] = await Promise.all([
        supabase.from('students').select('*').order('created_at', { ascending: false }),
        supabase.from('meetings').select('*').order('meeting_date', { ascending: false }),
        supabase.from('action_items').select('*').order('due_date', { ascending: true }),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (meetingsRes.error) throw meetingsRes.error;
      if (actionsRes.error) throw actionsRes.error;

      setStudents(studentsRes.data || []);
      setMeetings(meetingsRes.data || []);
      setActions(actionsRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load students from Supabase.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStudents();
  }, [user?.id]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleEditClick(student) {
    setEditingId(student.id);
    setForm({
      name: student.name,
      register_number: student.register_number,
      department: student.department,
      assigned_tutor: student.assigned_tutor,
    });
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canManage) {
      setError('Only Tutors and HoD can add or edit student records.');
      return;
    }

    if (!isSupabaseConfigured || !user?.id) {
      setError('Please sign in with a configured Supabase account.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      register_number: form.register_number.trim().toUpperCase(),
      department: form.department.trim(),
      assigned_tutor: form.assigned_tutor.trim(),
    };

    if (!payload.name || !payload.register_number || !payload.department || !payload.assigned_tutor) {
      setError('Please fill in all student fields.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      if (editingId) {
        // Keep existing tutor_user_id ownership unchanged on update
        const { error: updateError } = await supabase
          .from('students')
          .update(payload)
          .eq('id', editingId);

        if (updateError) throw updateError;
        setMessage('Student details updated and saved to Supabase.');
      } else {
        // Set tutor_user_id to authenticated user's ID to match schema_secure.sql RLS
        const { error: insertError } = await supabase
          .from('students')
          .insert([{ ...payload, tutor_user_id: user.id }]);

        if (insertError) throw insertError;
        setMessage('New student added and saved to Supabase.');
      }

      setForm(EMPTY_FORM);
      setEditingId(null);
      await fetchStudents();
    } catch (err) {
      if (err.code === '23505') {
        setError('A student with this register number already exists.');
      } else {
        setError(err.message || 'Could not save student details.');
      }
    } finally {
      setSaving(false);
    }
  }

  const query = search.trim().toLowerCase();
  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(query) ||
      s.register_number.toLowerCase().includes(query) ||
      s.department.toLowerCase().includes(query) ||
      s.assigned_tutor.toLowerCase().includes(query)
  );

  const studentMeetings = viewingStudent
    ? meetings.filter(
        (m) => Array.isArray(m.student_ids) && m.student_ids.includes(viewingStudent.id)
      )
    : [];

  const studentActions = viewingStudent
    ? actions.filter((a) => a.student_id === viewingStudent.id)
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Student Management</h1>
          <p className="page-subtitle">
            {canManage
              ? 'Add, view, and edit permitted student details stored in the '
              : 'View your linked student record from the '}
            <code>students</code> table.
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

      {/* Add / Edit Student Form (Tutor & HoD only) */}
      {canManage && (
        <div className="card">
          <div className="card-header">
            <h2>{editingId ? 'Edit Student Details' : 'Add New Student'}</h2>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCancelEdit}
              >
                Cancel Edit
              </button>
            )}
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="student-name" className="form-label">
                    Student Name
                  </label>
                  <input
                    id="student-name"
                    name="name"
                    type="text"
                    className="form-input"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g., Aarav Sharma"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="register-number" className="form-label">
                    Register Number
                  </label>
                  <input
                    id="register-number"
                    name="register_number"
                    type="text"
                    className="form-input"
                    value={form.register_number}
                    onChange={handleChange}
                    placeholder="e.g., CSE2024001"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="department" className="form-label">
                    Department
                  </label>
                  <input
                    id="department"
                    name="department"
                    type="text"
                    className="form-input"
                    value={form.department}
                    onChange={handleChange}
                    placeholder="e.g., Computer Science"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="assigned-tutor" className="form-label">
                    Assigned Tutor
                  </label>
                  <input
                    id="assigned-tutor"
                    name="assigned_tutor"
                    type="text"
                    className="form-input"
                    value={form.assigned_tutor}
                    onChange={handleChange}
                    placeholder="e.g., Dr. Priya Nair"
                    required
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !isSupabaseConfigured}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                    ? 'Update Student'
                    : 'Add Student'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Students Table */}
      <div className="card">
        <div className="card-header">
          <h2>Student List ({filteredStudents.length})</h2>
          <input
            type="search"
            className="form-input search-input"
            placeholder="Search name, reg. no, tutor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search students"
          />
        </div>

        {loading ? (
          <div className="empty-state">Loading students...</div>
        ) : filteredStudents.length === 0 ? (
          <div className="empty-state">
            {students.length === 0
              ? canManage
                ? 'No permitted students found yet. Add your first student above or link existing records in Supabase.'
                : 'No student profile is linked to your account yet.'
              : 'No students match your search.'}
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Register Number</th>
                  <th>Department</th>
                  <th>Assigned Tutor</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td className="cell-primary">{student.name}</td>
                    <td>
                      <code>{student.register_number}</code>
                    </td>
                    <td>{student.department}</td>
                    <td>{student.assigned_tutor}</td>
                    <td>
                      <div className="btn-group">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setViewingStudent(student)}
                        >
                          View
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleEditClick(student)}
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Student Details Modal */}
      <Modal
        isOpen={Boolean(viewingStudent)}
        title="Student Details"
        onClose={() => setViewingStudent(null)}
      >
        {viewingStudent && (
          <div>
            <div className="detail-list">
              <div>
                <div className="detail-item-label">Student Name</div>
                <div className="detail-item-value">{viewingStudent.name}</div>
              </div>
              <div>
                <div className="detail-item-label">Register Number</div>
                <div className="detail-item-value">{viewingStudent.register_number}</div>
              </div>
              <div>
                <div className="detail-item-label">Department</div>
                <div className="detail-item-value">{viewingStudent.department}</div>
              </div>
              <div>
                <div className="detail-item-label">Assigned Tutor</div>
                <div className="detail-item-value">{viewingStudent.assigned_tutor}</div>
              </div>
            </div>

            <div className="detail-section">
              <h4>Meetings ({studentMeetings.length})</h4>
              {studentMeetings.length === 0 ? (
                <p className="cell-muted">No meetings recorded for this student.</p>
              ) : (
                <ul className="mini-list">
                  {studentMeetings.map((m) => (
                    <li className="mini-list-item" key={m.id}>
                      <span>{m.purpose}</span>
                      <span className="cell-muted">{formatDate(m.meeting_date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="detail-section">
              <h4>Action Items ({studentActions.length})</h4>
              {studentActions.length === 0 ? (
                <p className="cell-muted">No action items assigned to this student.</p>
              ) : (
                <ul className="mini-list">
                  {studentActions.map((a) => (
                    <li className="mini-list-item" key={a.id}>
                      <div>
                        <div>{a.title}</div>
                        <div className="cell-muted">Due {formatDate(a.due_date)}</div>
                      </div>
                      <span className={getStatusClass(a.status)}>{a.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
              {canManage && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const selected = viewingStudent;
                    setViewingStudent(null);
                    handleEditClick(selected);
                  }}
                >
                  Edit Student
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setViewingStudent(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
