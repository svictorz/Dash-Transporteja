-- Preserva a visão global de admin/financeiro/fiscal e libera ao Operacional
-- os próprios compromissos. Dados financeiros seguem com a permissão atual.
DROP POLICY IF EXISTS "Calendar - select scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - insert scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - update scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - delete scoped" ON public.calendar_events;

CREATE POLICY "Calendar - select scoped" ON public.calendar_events
FOR SELECT TO authenticated USING (
  public.current_user_has_any_role(ARRAY['admin','financeiro','fiscal']::text[])
  OR (public.current_user_has_any_role(ARRAY['operacional']::text[]) AND created_by_user_id = auth.uid())
);
CREATE POLICY "Calendar - insert scoped" ON public.calendar_events
FOR INSERT TO authenticated WITH CHECK (
  public.current_user_has_any_role(ARRAY['admin','financeiro','fiscal']::text[])
  OR (public.current_user_has_any_role(ARRAY['operacional']::text[]) AND created_by_user_id = auth.uid())
);
CREATE POLICY "Calendar - update scoped" ON public.calendar_events
FOR UPDATE TO authenticated USING (
  public.current_user_has_any_role(ARRAY['admin','financeiro','fiscal']::text[])
  OR (public.current_user_has_any_role(ARRAY['operacional']::text[]) AND created_by_user_id = auth.uid())
) WITH CHECK (
  public.current_user_has_any_role(ARRAY['admin','financeiro','fiscal']::text[])
  OR (public.current_user_has_any_role(ARRAY['operacional']::text[]) AND created_by_user_id = auth.uid())
);
CREATE POLICY "Calendar - delete scoped" ON public.calendar_events
FOR DELETE TO authenticated USING (
  public.current_user_has_any_role(ARRAY['admin','financeiro','fiscal']::text[])
  OR (public.current_user_has_any_role(ARRAY['operacional']::text[]) AND created_by_user_id = auth.uid())
);
