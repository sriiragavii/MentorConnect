import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { getCurrentUser, onAuthChange } from './lib/auth';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import MeetingsPage from './pages/MeetingsPage';
import ActionsPage from './pages/ActionsPage';

function ProtectedRoute({ user, children }) {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const currentUser = await getCurrentUser();
        if (active) {
          setUser(currentUser);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    loadSession();

    const unsubscribe = onAuthChange((updatedUser) => {
      if (active) {
        setUser(updatedUser);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (authLoading) {
    return (
      <div className="login-page">
        <div className="login-card" style={{ textAlign: 'center' }}>
          <div className="login-logo" style={{ margin: '0 auto 1rem' }}>
            MC
          </div>
          <p className="page-subtitle">Checking authentication session...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <LoginPage onLogin={(loggedInUser) => setUser(loggedInUser)} />
          )
        }
      />

      <Route
        element={
          <ProtectedRoute user={user}>
            <Layout user={user} onLogout={() => setUser(null)} />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage user={user} />} />
        <Route path="/students" element={<StudentsPage user={user} />} />
        <Route path="/meetings" element={<MeetingsPage user={user} />} />
        <Route path="/actions" element={<ActionsPage user={user} />} />
      </Route>

      <Route
        path="*"
        element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}
