import { isSupabaseConfigured, supabase } from './supabase';

export const ALLOWED_ROLES = ['tutor', 'student', 'hod'];

const ROLE_LABELS = {
  tutor: 'Tutor',
  student: 'Student',
  hod: 'HoD',
};

/**
 * Convert a Supabase Auth user object into the shape used by MentorConnect.
 * Authorization role is read strictly from server-controlled app_metadata
 * (never from user-editable user_metadata).
 */
export function mapSupabaseUser(authUser) {
  if (!authUser) return null;

  const rawRole = String(authUser.app_metadata?.role || '').trim().toLowerCase();
  const role = ALLOWED_ROLES.includes(rawRole) ? rawRole : null;

  if (!role) return null;

  const displayName =
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    authUser.email?.split('@')[0] ||
    ROLE_LABELS[role];

  return {
    id: authUser.id,
    email: authUser.email || '',
    role,
    roleLabel: ROLE_LABELS[role],
    name: displayName,
    department: authUser.user_metadata?.department || 'MentorConnect',
  };
}

export async function getCurrentUser() {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) return null;

  return mapSupabaseUser(data.user);
}

export function onAuthChange(callback) {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const mapped = mapSupabaseUser(session?.user ?? null);
    callback(mapped);
  });

  return () => {
    data?.subscription?.unsubscribe();
  };
}

export async function loginUser(email, password, selectedRole) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      user: null,
      error:
        'Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return {
      user: null,
      error: error.message || 'Invalid email or password.',
    };
  }

  const mappedUser = mapSupabaseUser(data.user);

  if (!mappedUser) {
    await supabase.auth.signOut();
    return {
      user: null,
      error:
        'This account has no valid role assigned in app_metadata (expected "tutor", "student", or "hod"). Ask your admin to set it in Supabase.',
    };
  }

  const expectedRole = selectedRole?.toLowerCase();
  if (expectedRole && mappedUser.role !== expectedRole) {
    await supabase.auth.signOut();
    return {
      user: null,
      error: `This account is registered as ${mappedUser.roleLabel}. Please switch to the ${mappedUser.roleLabel} Login tab.`,
    };
  }

  return { user: mappedUser, error: null };
}

export async function logoutUser() {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}
