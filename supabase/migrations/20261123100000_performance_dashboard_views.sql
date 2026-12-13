ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS high_performance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS performance_leader boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_performance_dashboard_user_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
    AND ROW(NEW.role, NEW.high_performance, NEW.performance_leader)
      IS DISTINCT FROM ROW(OLD.role, OLD.high_performance, OLD.performance_leader)
    AND NOT public.current_user_has_any_role(ARRAY['admin']::text[])
  THEN
    RAISE EXCEPTION 'Apenas administradores podem atribuir cargos e configurar os dashboards.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_performance_dashboard_user_fields() FROM PUBLIC;

DROP TRIGGER IF EXISTS users_guard_performance_dashboard_fields ON public.users;
CREATE TRIGGER users_guard_performance_dashboard_fields
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_performance_dashboard_user_fields();

NOTIFY pgrst, 'reload schema';
