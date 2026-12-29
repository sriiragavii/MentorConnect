import React from 'react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function SetupBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="alert alert-warning" role="alert">
      <div>
        <strong>Supabase is not connected yet.</strong> Add your{' '}
        <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
        <code>.env</code>, run <code>supabase/schema.sql</code> in the Supabase SQL Editor,
        and restart the dev server.
      </div>
    </div>
  );
}
