-- O Calendário é exclusivo dos perfis admin, financeiro e fiscal.
DROP POLICY IF EXISTS "Calendar - select scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - insert scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - update scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Calendar - delete scoped" ON public.calendar_events;
DROP POLICY IF EXISTS "Authenticated users can read calendar events" ON public.calendar_events;
DROP POLICY IF EXISTS "Admins and operators can modify calendar events" ON public.calendar_events;

CREATE POLICY "Calendar - select scoped" ON public.calendar_events
  FOR SELECT TO authenticated USING (public.current_user_has_any_role(ARRAY['admin', 'financeiro', 'fiscal']::text[]));
CREATE POLICY "Calendar - insert scoped" ON public.calendar_events
  FOR INSERT TO authenticated WITH CHECK (public.current_user_has_any_role(ARRAY['admin', 'financeiro', 'fiscal']::text[]));
CREATE POLICY "Calendar - update scoped" ON public.calendar_events
  FOR UPDATE TO authenticated
  USING (public.current_user_has_any_role(ARRAY['admin', 'financeiro', 'fiscal']::text[]))
  WITH CHECK (public.current_user_has_any_role(ARRAY['admin', 'financeiro', 'fiscal']::text[]));
CREATE POLICY "Calendar - delete scoped" ON public.calendar_events
  FOR DELETE TO authenticated USING (public.current_user_has_any_role(ARRAY['admin', 'financeiro', 'fiscal']::text[]));
