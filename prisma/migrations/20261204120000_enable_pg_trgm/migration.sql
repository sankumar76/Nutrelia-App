-- Trigram matching for food search (architecture section 5.3). No tables yet: they arrive with
-- the stories that need them. IF NOT EXISTS keeps a re-run harmless.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
