ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'ai_assistant';
ALTER TABLE public.ai_usage_events ALTER COLUMN business_id DROP NOT NULL;