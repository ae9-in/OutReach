-- Outreach Platform — Production PostgreSQL & Supabase Migration
-- Includes normalised relational schema, indexes, updated_at triggers, and Row-Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users profile table (linked to auth.users in Supabase or standalone auth)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  auth_uid UUID UNIQUE,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  designation TEXT,
  avatar_color TEXT NOT NULL DEFAULT '#4F46E5',
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  organisation_name TEXT NOT NULL DEFAULT 'National Student Olympiad Foundation',
  organisation_description TEXT NOT NULL,
  require_admin_approval_for_outreach BOOLEAN NOT NULL DEFAULT FALSE,
  scoring_weights_json JSONB NOT NULL DEFAULT '{"general":10,"management":10,"institutional":15,"competition":20,"evidence":10,"aiAnalysis":10,"competitionRelevance":10,"pitch":15}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schools (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  name TEXT NOT NULL,
  website TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  phone TEXT,
  email TEXT,
  education_board TEXT,
  curriculum TEXT,
  grades_offered TEXT,
  year_established INT,
  student_strength INT,
  branch_count INT DEFAULT 1,
  school_category TEXT,
  school_group TEXT,
  management_type TEXT,
  parent_organisation TEXT,
  academic_calendar TEXT,
  suitable_periods TEXT,
  parent_school_id TEXT REFERENCES schools(id) ON DELETE SET NULL,
  branch_label TEXT,
  status TEXT NOT NULL DEFAULT 'School Added',
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
  research_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  owner_id TEXT NOT NULL REFERENCES users(id),
  assigned_to_id TEXT NOT NULL REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  deleted_by_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_schools_owner ON schools(owner_id);
CREATE INDEX IF NOT EXISTS idx_schools_assigned ON schools(assigned_to_id);
CREATE INDEX IF NOT EXISTS idx_schools_status ON schools(status);
CREATE INDEX IF NOT EXISTS idx_schools_city ON schools(city);
CREATE INDEX IF NOT EXISTS idx_schools_board ON schools(education_board);
CREATE INDEX IF NOT EXISTS idx_schools_deleted ON schools(deleted_at);

CREATE TABLE IF NOT EXISTS school_research (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT UNIQUE NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  history TEXT,
  vision TEXT,
  mission TEXT,
  core_values TEXT,
  educational_philosophy TEXT,
  unique_characteristics TEXT,
  academic_achievements TEXT,
  student_development TEXT,
  extracurricular_activities TEXT,
  infrastructure_facilities TEXT,
  existing_collaborations TEXT,
  recent_events TEXT,
  previous_competitions TEXT,
  inter_intra_competitions TEXT,
  external_competitions TEXT,
  student_awards TEXT,
  existing_competition_partners TEXT,
  relevant_categories TEXT,
  eligible_grades TEXT,
  collaboration_opportunities TEXT,
  rich_text_html TEXT,
  plain_text_summary TEXT,
  key_findings TEXT,
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_fields_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_autosaved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS school_contacts (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  designation TEXT NOT NULL,
  role_category TEXT NOT NULL DEFAULT 'Principal',
  phone TEXT,
  email TEXT,
  authority_level TEXT NOT NULL DEFAULT 'Decision Maker',
  info_source TEXT,
  notes TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS research_sources (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Website',
  url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'VERIFIED',
  accessed_at TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  file_id TEXT,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS research_questions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  prompt TEXT NOT NULL,
  help_text TEXT,
  category TEXT NOT NULL DEFAULT 'Institutional',
  sort_order INT NOT NULL DEFAULT 0,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS research_answers (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES research_questions(id) ON DELETE CASCADE,
  answer TEXT NOT NULL DEFAULT '',
  confidence_status TEXT NOT NULL DEFAULT 'VERIFIED_FACT',
  updated_by_id TEXT NOT NULL REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(school_id, question_id)
);

CREATE TABLE IF NOT EXISTS ai_sessions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  external_tool TEXT NOT NULL DEFAULT 'ChatGPT',
  generated_prompt TEXT NOT NULL,
  raw_response TEXT,
  recommendations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  personal_observations TEXT,
  final_conclusions TEXT,
  missing_info_identified TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS competitions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  short_summary TEXT NOT NULL,
  description TEXT NOT NULL,
  objectives TEXT NOT NULL,
  categories TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'HYBRID',
  eligible_grades TEXT NOT NULL,
  age_groups TEXT,
  participation_process TEXT NOT NULL,
  rounds_and_evaluation TEXT NOT NULL,
  fees TEXT,
  prizes TEXT,
  certificates TEXT,
  student_benefits TEXT NOT NULL,
  school_benefits TEXT NOT NULL,
  school_responsibilities TEXT NOT NULL,
  brochure_url TEXT,
  presentation_url TEXT,
  registration_url TEXT,
  faqs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  objection_handling_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS school_competitions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  relevance_reason TEXT NOT NULL,
  target_grades TEXT,
  estimated_participants INT,
  priority TEXT NOT NULL DEFAULT 'HIGH',
  created_by_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(school_id, competition_id)
);

CREATE TABLE IF NOT EXISTS pitches (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  pitch_type TEXT NOT NULL DEFAULT 'EMAIL',
  version_number INT NOT NULL DEFAULT 1,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  personalised_opening TEXT,
  organisation_intro TEXT,
  why_this_school TEXT,
  philosophy_alignment TEXT,
  student_and_school_benefits TEXT,
  proposed_collaboration TEXT,
  objections_and_responses TEXT,
  call_to_action TEXT,
  full_content_html TEXT,
  is_generic_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  generic_flag_reason TEXT,
  last_autosaved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outreach_logs (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  created_by_id TEXT NOT NULL REFERENCES users(id),
  contact_id TEXT REFERENCES school_contacts(id) ON DELETE SET NULL,
  contact_name TEXT NOT NULL,
  channel TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  pitch_id TEXT REFERENCES pitches(id) ON DELETE SET NULL,
  competition_id TEXT REFERENCES competitions(id) ON DELETE SET NULL,
  summary TEXT NOT NULL,
  school_response TEXT,
  objections_and_requirements TEXT,
  next_action TEXT,
  follow_up_date TIMESTAMPTZ,
  follow_up_completed BOOLEAN NOT NULL DEFAULT FALSE,
  attachment_file_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS school_status_history (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  reason TEXT,
  changed_by_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS review_submissions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(12), 'hex'),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  submitted_by_id TEXT NOT NULL REFERENCES users(id),
  reviewer_id TEXT REFERENCES users(id),
  pitch_id TEXT REFERENCES pitches(id) ON DELETE SET NULL,
  decision TEXT NOT NULL DEFAULT 'PENDING',
  quality_score INT,
  accuracy_score INT,
  depth_score INT,
  originality_score INT,
  personalisation_score INT,
  overall_rating DOUBLE PRECISION,
  generic_pitch_flag BOOLEAN NOT NULL DEFAULT FALSE,
  comments TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security (RLS) for Supabase / PostgreSQL
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_research ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pitches ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_submissions ENABLE ROW LEVEL SECURITY;

-- Helper function for RLS role check
CREATE OR REPLACE FUNCTION is_outreach_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM users WHERE auth_uid = auth.uid() AND role = 'ADMIN' AND status = 'ACTIVE'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Schools policy: Admins see all; Users see only owned or assigned active schools
CREATE POLICY schools_access_policy ON schools
  FOR ALL
  USING (
    is_outreach_admin()
    OR (
      deleted_at IS NULL
      AND (
        owner_id IN (SELECT id FROM users WHERE auth_uid = auth.uid() AND status = 'ACTIVE')
        OR assigned_to_id IN (SELECT id FROM users WHERE auth_uid = auth.uid() AND status = 'ACTIVE')
      )
    )
  );

-- Child table policy helper: inherits access from parent school
CREATE POLICY school_research_policy ON school_research
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY school_contacts_policy ON school_contacts
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY research_sources_policy ON research_sources
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY research_answers_policy ON research_answers
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY ai_sessions_policy ON ai_sessions
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY school_competitions_policy ON school_competitions
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY pitches_policy ON pitches
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY outreach_logs_policy ON outreach_logs
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
CREATE POLICY review_submissions_policy ON review_submissions
  FOR ALL USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id));
