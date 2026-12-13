-- Programado é uma coluna do quadro, não um status adicional de frete.
UPDATE public.routes SET status = 'pickedUp' WHERE status = 'scheduled';
ALTER TABLE public.routes DROP CONSTRAINT IF EXISTS routes_status_check;
ALTER TABLE public.routes ADD CONSTRAINT routes_status_check CHECK (
  status IN ('pending','pickedUp','inTransit','delivered','documentation','cancelled')
);
