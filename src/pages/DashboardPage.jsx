import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatDate, getStatusClass } from '../utils/format';

export default function DashboardPage({ user }) {
  const [students, setStudents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDashboard() {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [studentsRes, meetingsRes, actionsRes] = await Promise.all([
          supabase.from('students').select('*').order('name'),
          supabase
            .from('meetings')
            .select('*')
            .order('meeting_date', { ascending: false }),
          supabase
            .from('action_items')
            .select('*, students(name, register_number)')
            .order('due_date', { ascending: true }),
        ]);

        if (studentsRes.error) throw studentsRes.error;
        if (meetingsRes.error) throw meetingsRes.error;
        if (actionsRes.error) throw actionsRes.error;

        setStudents(studentsRes.data || []);
        setMeetings(meetingsRes.data || []);
        setActions(actionsRes.data || []);
      } catch (err) {
        setError(err.message || 'Failed to load dashboard data from Supabase.');
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const totalStudents = students.length;
  const scheduledMeetings = meetings.length;
  const pendingActions = actions.filter((item) => item.status !== 'Completed');

  const studentNameMap = Object.fromEntries(students.map((s) => [s.id, s.name]));

  function getMeetingStudentNames(studentIds) {
    if (!Array.isArray(studentIds) || studentIds.length === 0) return '—';
    return studentIds.map((id) => studentNameMap[id] || 'Unknown').join(', ');
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="page-subtitle">
            Welcome back, {user.name} ({user.roleLabel}). Here is your mentoring overview.
          </p>
        </div>
        <div className="btn-group">
          <Link to="/students" className="btn btn-secondary">
            {user.role === 'student' ? 'View Profile' : 'Manage Students'}
          </Link>
          {user.role !== 'student' ? (
            <Link to="/meetings" className="btn btn-primary">
              Schedule Meeting
            </Link>
          ) : (
            <Link to="/actions" className="btn btn-primary">
              View Actions
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Students</div>
            <div className="stat-value">{loading ? '—' : totalStudents}</div>
            <div className="stat-hint">Registered wards</div>
          </div>
          <div className="stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="stat-card stat-card-blue">
          <div>
            <div className="stat-label">Scheduled Meetings</div>
            <div className="stat-value">{loading ? '—' : scheduledMeetings}</div>
            <div className="stat-hint">Tutor-ward sessions</div>
          </div>
          <div className="stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
        </div>

        <div className="stat-card stat-card-amber">
          <div>
            <div className="stat-label">Pending Actions</div>
            <div className="stat-value">{loading ? '—' : pendingActions.length}</div>
            <div className="stat-hint">Pending or in progress</div>
          </div>
          <div className="stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          </div>
        </div>
      </div>

      {/* Quick Overview Tables */}
      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2>Recent &amp; Upcoming Meetings</h2>
            <Link to="/meetings" className="btn-link">
              View All
            </Link>
          </div>
          {loading ? (
            <div className="empty-state">Loading meetings...</div>
          ) : meetings.length === 0 ? (
            <div className="empty-state">No meetings scheduled yet.</div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Purpose</th>
                    <th>Students</th>
                  </tr>
                </thead>
                <tbody>
                  {meetings.slice(0, 5).map((meeting) => (
                    <tr key={meeting.id}>
                      <td className="cell-muted" style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(meeting.meeting_date)}
                      </td>
                      <td className="cell-primary">{meeting.purpose}</td>
                      <td className="cell-muted">
                        {getMeetingStudentNames(meeting.student_ids)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2>Pending Action Items</h2>
            <Link to="/actions" className="btn-link">
              View All
            </Link>
          </div>
          {loading ? (
            <div className="empty-state">Loading action items...</div>
          ) : pendingActions.length === 0 ? (
            <div className="empty-state">All action items are completed.</div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Action Item</th>
                    <th>Student</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingActions.slice(0, 5).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-primary">{item.title}</div>
                        <div className="cell-muted">Due {formatDate(item.due_date)}</div>
                      </td>
                      <td className="cell-muted">{item.students?.name || '—'}</td>
                      <td>
                        <span className={getStatusClass(item.status)}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
