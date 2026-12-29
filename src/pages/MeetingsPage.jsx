import React, { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Modal from '../components/Modal';
import { formatDate } from '../utils/format';

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function MeetingsPage({ user }) {
  const canSchedule = user?.role === 'hod' || user?.role === 'tutor';

  const [students, setStudents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Schedule form state
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [meetingDate, setMeetingDate] = useState(getTodayDate());
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');

  // Notes modal state
  const [activeMeeting, setActiveMeeting] = useState(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  async function fetchData() {
    if (!isSupabaseConfigured || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [studentsRes, meetingsRes] = await Promise.all([
        supabase.from('students').select('*').order('name'),
        supabase
          .from('meetings')
          .select('*')
          .order('meeting_date', { ascending: false }),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (meetingsRes.error) throw meetingsRes.error;

      setStudents(studentsRes.data || []);
      setMeetings(meetingsRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load meetings from Supabase.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  function toggleStudent(studentId) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  }

  function handleSelectAll() {
    setSelectedStudentIds(students.map((s) => s.id));
  }

  function handleClearSelection() {
    setSelectedStudentIds([]);
  }

  async function handleScheduleSubmit(event) {
    event.preventDefault();
    if (!canSchedule) {
      setError('Only Tutors and HoD can schedule meetings.');
      return;
    }

    if (!isSupabaseConfigured || !user?.id) {
      setError('Please sign in with a configured Supabase account.');
      return;
    }

    if (selectedStudentIds.length === 0) {
      setError('Please select at least one student for the meeting.');
      return;
    }

    if (!meetingDate || !purpose.trim()) {
      setError('Please enter a meeting date and purpose.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      // Set created_by to authenticated user's ID to match schema_secure.sql RLS
      const { error: insertError } = await supabase.from('meetings').insert([
        {
          student_ids: selectedStudentIds,
          meeting_date: meetingDate,
          purpose: purpose.trim(),
          notes: notes.trim(),
          created_by: user.id,
        },
      ]);

      if (insertError) throw insertError;

      setSelectedStudentIds([]);
      setMeetingDate(getTodayDate());
      setPurpose('');
      setNotes('');
      setMessage('Meeting scheduled and saved to Supabase.');
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to schedule meeting.');
    } finally {
      setSaving(false);
    }
  }

  function canEditNotes(meeting) {
    return user?.role === 'hod' || (user?.role === 'tutor' && meeting.created_by === user.id);
  }

  function openNotesModal(meeting) {
    setActiveMeeting(meeting);
    setDraftNotes(meeting.notes || '');
    setError('');
    setMessage('');
  }

  async function handleSaveNotes(event) {
    event.preventDefault();
    if (!activeMeeting) return;

    setSavingNotes(true);
    setError('');
    setMessage('');

    try {
      const { error: updateError } = await supabase
        .from('meetings')
        .update({ notes: draftNotes.trim() })
        .eq('id', activeMeeting.id);

      if (updateError) throw updateError;

      setActiveMeeting(null);
      setMessage('Meeting notes saved to Supabase.');
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to save meeting notes.');
    } finally {
      setSavingNotes(false);
    }
  }

  const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Meeting Management</h1>
          <p className="page-subtitle">
            {canSchedule
              ? 'Schedule mentoring meetings, select students, and save notes in the '
              : 'View mentoring meetings scheduled for you in the '}
            <code>meetings</code> table.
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

      {/* Schedule Meeting Form (Tutor & HoD only) */}
      {canSchedule && (
        <div className="card">
          <div className="card-header">
            <h2>Schedule a New Meeting</h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleScheduleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="meeting-date" className="form-label">
                    Meeting Date
                  </label>
                  <input
                    id="meeting-date"
                    type="date"
                    className="form-input"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="meeting-purpose" className="form-label">
                    Purpose
                  </label>
                  <input
                    id="meeting-purpose"
                    type="text"
                    className="form-input"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g., Mid-Semester Progress Review"
                    required
                  />
                </div>

                <div className="form-group form-group-full">
                  <div className="checkbox-header">
                    <span className="form-label">
                      Select Students ({selectedStudentIds.length} selected)
                    </span>
                    {students.length > 0 && (
                      <div className="btn-group">
                        <button
                          type="button"
                          className="btn-link"
                          onClick={handleSelectAll}
                        >
                          Select All
                        </button>
                        <span className="cell-muted">&bull;</span>
                        <button
                          type="button"
                          className="btn-link"
                          onClick={handleClearSelection}
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {loading ? (
                    <p className="cell-muted">Loading students...</p>
                  ) : students.length === 0 ? (
                    <p className="cell-muted">
                      No permitted students available. Please add or assign students first.
                    </p>
                  ) : (
                    <div className="checkbox-grid">
                      {students.map((student) => {
                        const isSelected = selectedStudentIds.includes(student.id);
                        return (
                          <label
                            key={student.id}
                            className={`checkbox-item ${
                              isSelected ? 'checkbox-item-selected' : ''
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleStudent(student.id)}
                            />
                            <span>
                              <strong>{student.name}</strong>
                              <span className="checkbox-sub">
                                {student.register_number} &bull; {student.department}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="form-group form-group-full">
                  <label htmlFor="meeting-notes" className="form-label">
                    Meeting Notes (Optional)
                  </label>
                  <textarea
                    id="meeting-notes"
                    className="form-textarea"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key discussion points, guidance given, or follow-ups..."
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !isSupabaseConfigured || students.length === 0}
                >
                  {saving ? 'Scheduling...' : 'Schedule Meeting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Meetings Table */}
      <div className="card">
        <div className="card-header">
          <h2>Scheduled Meetings ({meetings.length})</h2>
        </div>

        {loading ? (
          <div className="empty-state">Loading meetings...</div>
        ) : meetings.length === 0 ? (
          <div className="empty-state">
            {canSchedule
              ? 'No meetings scheduled yet. Use the form above to schedule one.'
              : 'No meetings have been scheduled for you yet.'}
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Purpose</th>
                  <th>Students</th>
                  <th>Notes</th>
                  {canSchedule && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {meetings.map((meeting) => {
                  const ids = Array.isArray(meeting.student_ids)
                    ? meeting.student_ids
                    : [];
                  const editable = canEditNotes(meeting);
                  return (
                    <tr key={meeting.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(meeting.meeting_date)}
                      </td>
                      <td className="cell-primary">{meeting.purpose}</td>
                      <td>
                        <div className="student-chips">
                          {ids.length === 0 ? (
                            <span className="cell-muted">None</span>
                          ) : (
                            ids.map((id) => (
                              <span className="chip" key={id}>
                                {studentMap[id]?.name || 'Unknown'}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="notes-preview">
                        {meeting.notes ? meeting.notes : 'No notes yet'}
                      </td>
                      {canSchedule && (
                        <td>
                          {editable ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openNotesModal(meeting)}
                            >
                              {meeting.notes ? 'Edit Notes' : 'Add Notes'}
                            </button>
                          ) : (
                            <span className="cell-muted">View only</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Meeting Notes Modal */}
      <Modal
        isOpen={Boolean(activeMeeting)}
        title="Meeting Notes"
        onClose={() => setActiveMeeting(null)}
      >
        {activeMeeting && (
          <form onSubmit={handleSaveNotes}>
            <div style={{ marginBottom: '1rem' }}>
              <div className="detail-item-label">Meeting</div>
              <div className="detail-item-value">{activeMeeting.purpose}</div>
              <div className="cell-muted" style={{ marginTop: '0.2rem' }}>
                {formatDate(activeMeeting.meeting_date)}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="modal-notes" className="form-label">
                Discussion Summary &amp; Notes
              </label>
              <textarea
                id="modal-notes"
                className="form-textarea"
                style={{ minHeight: '140px' }}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Write meeting notes here..."
              />
            </div>

            <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setActiveMeeting(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingNotes}
              >
                {savingNotes ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
