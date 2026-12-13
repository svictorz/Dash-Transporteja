-- Este endereço agora pertence a um usuário Comercial, sem exceção financeira.
CREATE OR REPLACE FUNCTION public.internal_finance_has_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM auth.users a LEFT JOIN public.users u ON u.id = a.id
    WHERE a.id = auth.uid()
      AND (u.role IN ('admin', 'financeiro') OR lower(trim(a.email)) IN (
        'transporteja00@gmail.com', 'jcnlogtransportes@gmail.com',
        'joaovictorpaiva89@gmail.com'
      ))
  );
$$;
