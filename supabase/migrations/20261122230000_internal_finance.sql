BEGIN;

CREATE TABLE public.internal_finance_workspace (
  id text PRIMARY KEY DEFAULT 'company' CHECK (id = 'company'),
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  version integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
INSERT INTO public.internal_finance_workspace(id) VALUES ('company');
ALTER TABLE public.internal_finance_workspace ENABLE ROW LEVEL SECURITY;

-- Consulta exclusivamente a identidade autenticada, nunca user_metadata.
CREATE FUNCTION public.internal_finance_has_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM auth.users a LEFT JOIN public.users u ON u.id = a.id
    WHERE a.id = auth.uid()
      AND (u.role IN ('admin', 'financeiro') OR lower(trim(a.email)) IN (
        'transporteja00@gmail.com', 'jcnlogtransportes@gmail.com',
        'joaovictorpaiva89@gmail.com', 'victorsousaaa93@gmail.com'
      ))
  );
$$;
REVOKE ALL ON FUNCTION public.internal_finance_has_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.internal_finance_has_access() TO authenticated;
CREATE POLICY internal_finance_read ON public.internal_finance_workspace
FOR SELECT TO authenticated USING (public.internal_finance_has_access());
REVOKE ALL ON public.internal_finance_workspace FROM anon, authenticated;
GRANT SELECT ON public.internal_finance_workspace TO authenticated;

-- Único caminho de escrita: controle de versão e autorização no servidor.
CREATE FUNCTION public.save_internal_finance(expected_version integer, next_data jsonb)
RETURNS SETOF public.internal_finance_workspace
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE current_version integer;
BEGIN
  IF NOT public.internal_finance_has_access() THEN
    RAISE EXCEPTION 'Acesso ao Financeiro não autorizado.' USING ERRCODE = '42501';
  END IF;
  IF next_data IS NULL OR jsonb_typeof(next_data) IS DISTINCT FROM 'object'
     OR jsonb_typeof(next_data->'accounts') IS DISTINCT FROM 'array'
     OR jsonb_typeof(next_data->'categories') IS DISTINCT FROM 'array'
     OR jsonb_typeof(next_data->'transactions') IS DISTINCT FROM 'array'
     OR jsonb_typeof(next_data->'series') IS DISTINCT FROM 'array'
     OR jsonb_typeof(next_data->'rules') IS DISTINCT FROM 'array'
     OR jsonb_typeof(next_data->'settings') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Documento financeiro inválido.';
  END IF;
  IF jsonb_array_length(next_data->'transactions') > 25000 OR octet_length(next_data::text) > 20000000 THEN
    RAISE EXCEPTION 'Limite de dados financeiros excedido.';
  END IF;
  SELECT w.version INTO current_version FROM public.internal_finance_workspace w WHERE w.id = 'company' FOR UPDATE;
  IF current_version IS DISTINCT FROM expected_version THEN
    RAISE EXCEPTION 'FINANCE_CONFLICT: dados alterados por outra sessão. Recarregue antes de salvar.' USING ERRCODE = '40001';
  END IF;
  RETURN QUERY UPDATE public.internal_finance_workspace w
    SET data = next_data, version = w.version + 1, updated_at = now(), updated_by = auth.uid()
    WHERE w.id = 'company' RETURNING w.*;
END;
$$;
REVOKE ALL ON FUNCTION public.save_internal_finance(integer,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_internal_finance(integer,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
