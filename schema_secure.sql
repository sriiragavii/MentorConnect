-- ============================================================
-- MentorConnect – Secure Row Level Security (RLS) Update
-- File: schema_secure.sql
-- ============================================================
-- Safe to run on an existing database:
--   * Keeps all existing records (NO DROP TABLE, DELETE, or TRUNCATE)
--   * Keeps Row Level Security enabled on all 3 tables
--   * Removes unrestricted public/anon access policies
--   * Grants access ONLY to authenticated users (Supabase Auth)
--   * Restricts HoD, Tutor, and Student access using app_metadata.role
--     and auth.uid() ownership columns
--
-- IMPORTANT:
--   Set each user's role inside Supabase Auth -> raw_app_meta_data
--   (app_metadata is server-controlled; users cannot edit it themselves):
--     - HoD:     {"role": "hod"}
--     - Tutor:   {"role": "tutor"}
--     - Student: {"role": "student"}
-- ============================================================

-- 1. Add nullable ownership columns (preserves all existing rows)
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS tutor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS student_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.action_items
  ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Helpful indexes for fast RLS policy evaluation
CREATE INDEX IF NOT EXISTS idx_students_tutor_user_id
  ON public.students (tutor_user_id);

CREATE INDEX IF NOT EXISTS idx_students_student_user_id
  ON public.students (student_user_id);

CREATE INDEX IF NOT EXISTS idx_meetings_created_by
  ON public.meetings (created_by);

CREATE INDEX IF NOT EXISTS idx_action_items_student_id
  ON public.action_items (student_id);

CREATE INDEX IF NOT EXISTS idx_action_items_assigned_by
  ON public.action_items (assigned_by);

-- 2. Helper function to read the user's server-assigned role from JWT app_metadata
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- 3. Remove public/anon table privileges & grant least-needed privileges to authenticated
REVOKE ALL ON TABLE public.students FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.meetings FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.action_items FROM anon, PUBLIC;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.meetings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.action_items TO authenticated;

-- 4. Ensure Row Level Security remains ENABLED on all 3 tables
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;

-- 5. Remove old unrestricted demo/public policies
DROP POLICY IF EXISTS "Allow demo access to students" ON public.students;
DROP POLICY IF EXISTS "Allow demo access to meetings" ON public.meetings;
DROP POLICY IF EXISTS "Allow demo access to action_items" ON public.action_items;

-- Clean up any previous copies of the policies below (safe for re-runs)
DROP POLICY IF EXISTS "students_select_permitted" ON public.students;
DROP POLICY IF EXISTS "students_insert_permitted" ON public.students;
DROP POLICY IF EXISTS "students_update_permitted" ON public.students;
DROP POLICY IF EXISTS "students_delete_permitted" ON public.students;

DROP POLICY IF EXISTS "meetings_select_permitted" ON public.meetings;
DROP POLICY IF EXISTS "meetings_insert_permitted" ON public.meetings;
DROP POLICY IF EXISTS "meetings_update_permitted" ON public.meetings;
DROP POLICY IF EXISTS "meetings_delete_permitted" ON public.meetings;

DROP POLICY IF EXISTS "action_items_select_permitted" ON public.action_items;
DROP POLICY IF EXISTS "action_items_insert_permitted" ON public.action_items;
DROP POLICY IF EXISTS "action_items_update_permitted" ON public.action_items;
DROP POLICY IF EXISTS "action_items_delete_permitted" ON public.action_items;

-- ============================================================
-- 6. POLICIES FOR: public.students
--    * HoD:     full access to all students
--    * Tutor:   full access only to their assigned wards (tutor_user_id = auth.uid())
--    * Student: read-only access to their own record (student_user_id = auth.uid())
-- ============================================================
CREATE POLICY "students_select_permitted"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND tutor_user_id = auth.uid())
    OR (public.current_user_role() = 'student' AND student_user_id = auth.uid())
  );

CREATE POLICY "students_insert_permitted"
  ON public.students
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND tutor_user_id = auth.uid())
  );

CREATE POLICY "students_update_permitted"
  ON public.students
  FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND tutor_user_id = auth.uid())
  )
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND tutor_user_id = auth.uid())
  );

CREATE POLICY "students_delete_permitted"
  ON public.students
  FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND tutor_user_id = auth.uid())
  );

-- ============================================================
-- 7. POLICIES FOR: public.meetings
--    * HoD:     full access to all meetings
--    * Tutor:   access to meetings they created or involving their assigned wards;
--               can only create/update meetings containing their own assigned wards
--    * Student: read-only access to meetings where their student id is in student_ids
-- ============================================================
CREATE POLICY "meetings_select_permitted"
  ON public.meetings
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND (
        created_by = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = ANY(meetings.student_ids)
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
    OR (
      public.current_user_role() = 'student'
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = ANY(meetings.student_ids)
          AND s.student_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "meetings_insert_permitted"
  ON public.meetings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND created_by = auth.uid()
      AND array_length(student_ids, 1) > 0
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(student_ids) AS mid
        WHERE NOT EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = mid
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "meetings_update_permitted"
  ON public.meetings
  FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND created_by = auth.uid())
  )
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND created_by = auth.uid()
      AND array_length(student_ids, 1) > 0
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(student_ids) AS mid
        WHERE NOT EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = mid
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "meetings_delete_permitted"
  ON public.meetings
  FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (public.current_user_role() = 'tutor' AND created_by = auth.uid())
  );

-- ============================================================
-- 8. POLICIES FOR: public.action_items
--    * HoD:     full access to all action items
--    * Tutor:   full access to action items they created or for their assigned wards
--    * Student: can read and update status on their own action items only
--               (cannot create, delete, or reassign to another student)
-- ============================================================
CREATE POLICY "action_items_select_permitted"
  ON public.action_items
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND (
        assigned_by = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = action_items.student_id
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
    OR (
      public.current_user_role() = 'student'
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = action_items.student_id
          AND s.student_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "action_items_insert_permitted"
  ON public.action_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND assigned_by = auth.uid()
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = action_items.student_id
          AND s.tutor_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "action_items_update_permitted"
  ON public.action_items
  FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND (
        assigned_by = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = action_items.student_id
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
    OR (
      public.current_user_role() = 'student'
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = action_items.student_id
          AND s.student_user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = action_items.student_id
          AND s.tutor_user_id = auth.uid()
      )
    )
    OR (
      public.current_user_role() = 'student'
      AND EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = action_items.student_id
          AND s.student_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "action_items_delete_permitted"
  ON public.action_items
  FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'hod'
    OR (
      public.current_user_role() = 'tutor'
      AND (
        assigned_by = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = action_items.student_id
            AND s.tutor_user_id = auth.uid()
        )
      )
    )
  );

-- ============================================================
-- Optional Verification Query (run separately after applying):
--
-- SELECT tablename, policyname, roles, cmd
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
-- ============================================================
