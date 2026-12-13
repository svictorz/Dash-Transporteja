-- Dez fretes fictícios para conferir o Dashboard de novembro de 2026.
-- Seguro para executar novamente: a observação identifica cada exemplo.
WITH owner AS (
  SELECT id FROM public.users WHERE lower(email) = 'transporteja00@gmail.com' LIMIT 1
), examples (seq, pickup_day, origin, origin_state, destination, destination_state,
            status, freight_value, nf_value, distance_km, weight, vehicle, freight_type) AS (
  VALUES
    (1, DATE '2026-11-03', 'São Paulo', 'SP', 'Campinas', 'SP', 'delivered', 4200::numeric, 28000::numeric, 99::numeric, '1800 kg', 'Toco', 'Fracionado'),
    (2, DATE '2026-11-05', 'Campinas', 'SP', 'Rio de Janeiro', 'RJ', 'delivered', 8600, 52000, 510, '4200 kg', 'Truck', 'Dedicado'),
    (3, DATE '2026-11-07', 'Belo Horizonte', 'MG', 'São Paulo', 'SP', 'delivered', 12300, 74000, 586, '6900 kg', 'Truck', 'Dedicado'),
    (4, DATE '2026-11-10', 'Curitiba', 'PR', 'Joinville', 'SC', 'delivered', 6500, 36000, 132, '2300 kg', 'Toco', 'Fracionado'),
    (5, DATE '2026-11-12', 'São Paulo', 'SP', 'Belo Horizonte', 'MG', 'delivered', 15400, 91000, 586, '8400 kg', 'Truck', 'Dedicado'),
    (6, DATE '2026-11-15', 'Rio de Janeiro', 'RJ', 'Vitória', 'ES', 'inTransit', 9800, 61000, 524, '5100 kg', 'Truck', 'Fracionado'),
    (7, DATE '2026-11-18', 'Goiânia', 'GO', 'Brasília', 'DF', 'pickedUp', 18100, 115000, 209, '10800 kg', 'Carreta', 'Dedicado'),
    (8, DATE '2026-11-20', 'Santos', 'SP', 'Sorocaba', 'SP', 'inTransit', 7300, 44000, 157, '3200 kg', 'Toco', 'Fracionado'),
    (9, DATE '2026-11-22', 'Ribeirão Preto', 'SP', 'São Paulo', 'SP', 'pending', 11100, 67000, 315, '6100 kg', 'Truck', 'Dedicado'),
    (10, DATE '2026-11-23', 'Campinas', 'SP', 'Curitiba', 'PR', 'cancelled', 5400, 33000, 477, '2700 kg', 'Toco', 'Fracionado')
)
INSERT INTO public.routes (
  origin, origin_state, destination, destination_state, vehicle, plate, weight,
  pickup_date, estimated_delivery, status, company_name, driver_name,
  freight_value, nf_value, driver_value, taxes_percent, taxes_value,
  seguro_percent, seguro_value, net_freight_value, commission_value,
  distance_km, freight_type, observation, created_by_user_id, created_at, updated_at
)
SELECT
  e.origin, e.origin_state, e.destination, e.destination_state, e.vehicle,
  'TST-' || lpad(e.seq::text, 4, '0'), e.weight,
  e.pickup_day::text, (e.pickup_day + 2)::text, e.status,
  'DEMONSTRAÇÃO - Cliente ' || lpad(e.seq::text, 2, '0'),
  'Motorista Exemplo ' || lpad(e.seq::text, 2, '0'),
  e.freight_value, e.nf_value, round(e.freight_value * 0.55, 2),
  18, round(e.freight_value * 0.18, 2),
  0.2, round(e.nf_value * 0.002, 2),
  round(e.freight_value * 0.27 - e.nf_value * 0.002, 2),
  round((e.freight_value * 0.27 - e.nf_value * 0.002) * 0.30, 2),
  e.distance_km, e.freight_type,
  'DEMO DASHBOARD 2026-11-23 #' || lpad(e.seq::text, 2, '0') || ' — frete fictício',
  owner.id, e.pickup_day + TIME '12:00:00' AT TIME ZONE 'America/Sao_Paulo',
  now()
FROM examples e CROSS JOIN owner
WHERE NOT EXISTS (
  SELECT 1 FROM public.routes r
  WHERE r.observation LIKE 'DEMO DASHBOARD 2026-11-23 #' || lpad(e.seq::text, 2, '0') || '%'
);
