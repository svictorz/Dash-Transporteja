-- As telas consultam a mesma tabela; publica somente os eventos permitidos pela RLS.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'routes') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.routes;
  END IF;
END $$;
