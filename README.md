# MentorConnect – Tutor-Ward Mentoring Portal

A simple, functional college mini project built with **React**, **JavaScript**, **CSS**, **React Router**, and **Supabase**.

## Features (5 Pages Only)

1. **Login Page (`/login`)** – Simple login for **Tutor** and **HoD** roles.
2. **Dashboard (`/dashboard`)** – Displays total students, scheduled meetings, pending actions, plus quick summary tables.
3. **Student Management (`/students`)** – Add, view, and edit student details (name, register number, department, assigned tutor) with search.
4. **Meeting Management (`/meetings`)** – Schedule meetings, select one or more students, enter date and purpose, and save or edit meeting notes.
5. **Action Tracker (`/actions`)** – Add action items, assign them to students, set due dates, filter by status, and update status (`Pending`, `In Progress`, `Completed`).

## Database Tables (3 Tables Only)

The SQL script in `supabase/schema.sql` creates only these three tables and inserts fictional sample data:

- `students` – Student name, register number, department, assigned tutor
- `meetings` – Selected student IDs (`UUID[]`), meeting date, purpose, notes
- `action_items` – Student reference (`student_id`), action title, due date, status

## Demo Login Credentials

| Role | Email | Password |
| --- | --- | --- |
| Tutor | `tutor@mentorconnect.edu` | `tutor123` |
| HoD | `hod@mentorconnect.edu` | `hod123` |

> **Note:** For simplicity in a college mini project (and to keep only 3 database tables), login uses client-side demo accounts persisted in `localStorage`. All student, meeting, and action data is stored in Supabase and persists across page refreshes.

## How to Run the Project

### 1. Set Up Supabase

1. Go to [https://supabase.com](https://supabase.com) and create a new free project.
2. Open the **SQL Editor** in your Supabase dashboard.
3. Copy the contents of `supabase/schema.sql`, paste it into the editor, and click **Run**.
   - This creates the `students`, `meetings`, and `action_items` tables, adds RLS demo policies, and inserts fictional sample data.
4. Go to **Project Settings → API** and copy your:
   - **Project URL**
   - **Publishable key** (never copy or use your secret/service-role key in `.env`)

### 2. Configure Environment Variables

1. In the project root folder, copy `.env.example` to a new file named `.env`.
2. Replace the placeholder values with your real Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

### 3. Install & Start the App

```bash
npm install
npm run dev
```

*(On Windows PowerShell, if scripts are restricted, run `npm.cmd install` and `npm.cmd run dev`.)*

Open the local URL shown in the terminal (usually `http://localhost:5173`).

### 4. Build for Production

```bash
npm run build
```

## Project Structure

```text
MentorConnect/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── supabase/
│   └── schema.sql          # 3 tables + RLS demo policies + sample data
└── src/
    ├── main.jsx            # App entry point with BrowserRouter
    ├── App.jsx             # Route definitions
    ├── index.css           # Navy-blue & white responsive styling
    ├── lib/
    │   ├── supabase.js     # Supabase client setup
    │   └── auth.js         # Simple Tutor & HoD demo login helpers
    ├── utils/
    │   └── format.js       # Date and badge helpers
    ├── components/
    │   ├── Layout.jsx      # Navy sidebar & main content wrapper
    │   ├── Modal.jsx       # Reusable modal dialog
    │   └── SetupBanner.jsx # Reminder shown until .env is configured
    └── pages/
        ├── LoginPage.jsx
        ├── DashboardPage.jsx
        ├── StudentsPage.jsx
        ├── MeetingsPage.jsx
        └── ActionsPage.jsx
```
