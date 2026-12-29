-- ============================================================
-- MentorConnect – Tutor-Ward Mentoring Portal
-- Supabase Database Schema & Fictional Sample Data
-- ============================================================
-- Exactly THREE tables are created:
--   1. students
--   2. meetings
--   3. action_items
--
-- Run this entire script in the Supabase SQL Editor once.
-- ============================================================

-- 1. Students table
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  register_number TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL,
  assigned_tutor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Meetings table
-- student_ids stores one or more UUIDs from public.students(id)
CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_ids UUID[] NOT NULL DEFAULT '{}',
  meeting_date DATE NOT NULL,
  purpose TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Action Items table
CREATE TABLE IF NOT EXISTS public.action_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;

-- Simple demo policies so the mini-project frontend (anon key) can
-- read, insert, and update records without extra auth tables.
-- Note: For a production deployment, restrict these policies with Supabase Auth.
DROP POLICY IF EXISTS "Allow demo access to students" ON public.students;
CREATE POLICY "Allow demo access to students"
  ON public.students
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow demo access to meetings" ON public.meetings;
CREATE POLICY "Allow demo access to meetings"
  ON public.meetings
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow demo access to action_items" ON public.action_items;
CREATE POLICY "Allow demo access to action_items"
  ON public.action_items
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Fictional Sample Data
-- ============================================================
INSERT INTO public.students (id, name, register_number, department, assigned_tutor)
VALUES
  ('11111111-1111-1111-1111-111111111101', 'Aarav Sharma',    'CSE2024001', 'Computer Science',       'Dr. Priya Nair'),
  ('11111111-1111-1111-1111-111111111102', 'Meera Krishnan',  'CSE2024002', 'Computer Science',       'Dr. Priya Nair'),
  ('11111111-1111-1111-1111-111111111103', 'Rohan Verma',     'ECE2024014', 'Electronics & Comm.',    'Prof. Arjun Menon'),
  ('11111111-1111-1111-1111-111111111104', 'Ananya Patel',    'IT2024008',  'Information Technology', 'Dr. Priya Nair'),
  ('11111111-1111-1111-1111-111111111105', 'Karthik Raj',     'CSE2024019', 'Computer Science',       'Prof. Arjun Menon'),
  ('11111111-1111-1111-1111-111111111106', 'Sneha Reddy',     'ECE2024022', 'Electronics & Comm.',    'Prof. Arjun Menon')
ON CONFLICT (register_number) DO NOTHING;

INSERT INTO public.meetings (id, student_ids, meeting_date, purpose, notes)
VALUES
  (
    '22222222-2222-2222-2222-222222222201',
    ARRAY[
      '11111111-1111-1111-1111-111111111101'::UUID,
      '11111111-1111-1111-1111-111111111102'::UUID
    ],
    CURRENT_DATE + 2,
    'Mid-Semester Academic Review',
    'Discuss internal test scores, attendance percentage, and upcoming lab submissions.'
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    ARRAY['11111111-1111-1111-1111-111111111103'::UUID],
    CURRENT_DATE + 5,
    'Attendance & Study Plan Check-in',
    'Review missed classes and prepare a weekly revision timetable.'
  ),
  (
    '22222222-2222-2222-2222-222222222203',
    ARRAY[
      '11111111-1111-1111-1111-111111111104'::UUID,
      '11111111-1111-1111-1111-111111111105'::UUID,
      '11111111-1111-1111-1111-111111111106'::UUID
    ],
    CURRENT_DATE - 3,
    'Mini-Project Topic Finalization',
    'All three students presented initial abstracts. Approved topics with minor scope refinements.'
  ),
  (
    '22222222-2222-2222-2222-222222222204',
    ARRAY['11111111-1111-1111-1111-111111111101'::UUID],
    CURRENT_DATE - 10,
    'Career & Internship Guidance',
    'Shortlisted three summer internship portals and reviewed resume draft.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.action_items (id, student_id, title, due_date, status)
VALUES
  (
    '33333333-3333-3333-3333-333333333301',
    '11111111-1111-1111-1111-111111111101',
    'Submit updated resume to placement cell',
    CURRENT_DATE + 4,
    'Pending'
  ),
  (
    '33333333-3333-3333-3333-333333333302',
    '11111111-1111-1111-1111-111111111103',
    'Attend extra tutorial for Digital Circuits',
    CURRENT_DATE + 3,
    'In Progress'
  ),
  (
    '33333333-3333-3333-3333-333333333303',
    '11111111-1111-1111-1111-111111111104',
    'Upload mini-project abstract PDF',
    CURRENT_DATE + 1,
    'Pending'
  ),
  (
    '33333333-3333-3333-3333-333333333304',
    '11111111-1111-1111-1111-111111111102',
    'Complete Data Structures lab record',
    CURRENT_DATE - 1,
    'Completed'
  ),
  (
    '33333333-3333-3333-3333-333333333305',
    '11111111-1111-1111-1111-111111111105',
    'Collect library reference book for DBMS',
    CURRENT_DATE + 6,
    'Pending'
  )
ON CONFLICT (id) DO NOTHING;
