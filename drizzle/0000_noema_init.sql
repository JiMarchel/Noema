-- Noema initial PostgreSQL schema (Supabase-ready with RLS enabled)

create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  item_type text not null check (item_type in ('word', 'phrase', 'sentence', 'grammar_pattern')),
  source_text text not null,
  target_text text not null,
  context text not null,
  example text,
  explanation text not null,
  source_title text,
  source_url text,
  cefr_estimate text check (cefr_estimate is null or cefr_estimate in ('A2', 'B1', 'B2', 'C1')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists learning_items_user_created_idx
  on public.learning_items (user_id, created_at desc);

create table if not exists public.review_states (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  learning_item_id uuid not null references public.learning_items(id) on delete cascade,
  format text not null check (format in ('cloze', 'meaning_recall', 'phrase_completion', 'pattern_production')),
  prompt text not null,
  focus_excerpt text not null,
  hint_id text not null,
  hint_en text not null,
  answer text not null,
  explanation_id text not null,
  explanation_en text not null,
  scheduler_state jsonb not null,
  due_at timestamptz not null default now(),
  last_review_at timestamptz,
  review_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists review_states_learning_item_idx
  on public.review_states (learning_item_id);

create index if not exists review_states_user_due_idx
  on public.review_states (user_id, due_at asc);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  original_text text not null,
  corrected_text text not null,
  is_correct boolean not null default false,
  hint text not null,
  summary text not null,
  corrections jsonb not null default '[]'::jsonb,
  language text not null default 'id' check (language in ('id', 'en')),
  model_provider text,
  model_name text,
  prompt_version text,
  created_at timestamptz not null default now()
);

create index if not exists journal_entries_user_created_idx
  on public.journal_entries (user_id, created_at desc);

create table if not exists public.grammar_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  sentence text not null,
  language text not null default 'id' check (language in ('id', 'en')),
  analysis_json jsonb not null,
  model_provider text,
  model_name text,
  prompt_version text,
  created_at timestamptz not null default now()
);

create index if not exists grammar_analyses_user_created_idx
  on public.grammar_analyses (user_id, created_at desc);

create table if not exists public.grammar_tree_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  sentence text not null,
  tree_type text not null check (tree_type in ('constituency', 'dependency')),
  language text not null default 'id' check (language in ('id', 'en')),
  tree_json jsonb not null,
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  model_provider text,
  model_name text,
  prompt_version text,
  created_at timestamptz not null default now()
);

create index if not exists grammar_tree_user_created_idx
  on public.grammar_tree_analyses (user_id, created_at desc);

create table if not exists public.user_errors (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default 'local-learner',
  error_category text not null check (error_category in ('grammar_error', 'unnatural', 'wrong_in_context')),
  concept text not null,
  occurrence_count integer not null default 1 check (occurrence_count >= 1),
  examples jsonb not null default '[]'::jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create unique index if not exists user_errors_user_cat_concept_uidx
  on public.user_errors (user_id, error_category, concept);

create index if not exists user_errors_user_count_idx
  on public.user_errors (user_id, occurrence_count desc, last_seen_at desc);

-- Enable RLS on every public table so the Supabase Data API cannot expose rows publicly.
-- TanStack Start server functions connect via PostgreSQL DATABASE_URL on the server.
alter table public.learning_items enable row level security;
alter table public.review_states enable row level security;
alter table public.journal_entries enable row level security;
alter table public.grammar_analyses enable row level security;
alter table public.grammar_tree_analyses enable row level security;
alter table public.user_errors enable row level security;
