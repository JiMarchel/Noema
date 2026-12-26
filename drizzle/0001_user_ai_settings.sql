-- Add per-user encrypted AI provider settings table (AES-256-GCM ciphertext only)

create table if not exists public.user_ai_settings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique,
  provider text not null check (provider in ('deepseek', 'gemini', 'openai', 'openrouter', 'anthropic', 'custom')),
  model text not null,
  base_url text not null,
  encrypted_api_key text,
  key_hint text,
  updated_at timestamptz not null default now()
);

alter table public.user_ai_settings enable row level security;
