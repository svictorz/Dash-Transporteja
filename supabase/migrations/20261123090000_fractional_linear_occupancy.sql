-- O fracionado usa o comprimento da maior peça como limite linear do Truck.
-- A capacidade linear vem da frota publicada; análises anteriores são imutáveis.
BEGIN;

CREATE OR REPLACE FUNCTION public.erp_revise_fractional_truck_after_fleet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE prior_config jsonb; truck jsonb; revision uuid;
BEGIN
  SELECT r.config INTO prior_config FROM public.erp_fractional_truck_active a
    JOIN public.erp_fractional_truck_revisions r ON r.id = a.revision_id WHERE a.id = 1;
  IF prior_config IS NULL THEN RETURN NEW; END IF;
  IF prior_config->>'rule_id' = 'FRACIONADO_JCN_V2' THEN
    truck := public.erp_validate_fractional_truck_v2(NEW.vehicles);
  ELSE
    truck := public.erp_validate_fractional_truck_config(prior_config, NEW.vehicles);
  END IF;
  INSERT INTO public.erp_fractional_truck_revisions(config,fleet,created_by)
    VALUES (prior_config, jsonb_build_array(jsonb_build_object('name','Truck',
      'payloadKg',truck->'payloadKg','volumeM3',truck->'volumeM3',
      'pricePerKm',truck->'pricePerKm','linearCapacityM',truck->'linearCapacityM',
      'active',COALESCE(truck->'active','true'::jsonb))),
      NEW.updated_by) RETURNING id INTO revision;
  UPDATE public.erp_fractional_truck_active SET revision_id = revision WHERE id = 1;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.erp_calculate_fractional_truck_v2(
  quote_draft jsonb, distance_km numeric, fleet jsonb,
  tax_percent numeric, insurance_percent numeric, margin_percent numeric
) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = public, pg_temp AS $$
DECLARE
  truck jsonb;
  weight_kg numeric;
  volume_m3 numeric;
  linear_m numeric;
  linear_capacity_m numeric;
  invoice numeric;
  operational_volume numeric;
  occupancy_weight numeric;
  occupancy_volume numeric;
  occupancy_linear numeric;
  occupancy numeric;
  trip_cost numeric;
  allocated_cost numeric;
  insurance_cost numeric;
  tax_cost numeric;
  antt_minimum numeric;
  final_value numeric;
  memory jsonb;
BEGIN
  IF distance_km IS NULL OR distance_km <= 0 THEN RAISE EXCEPTION 'INVALID_DISTANCE'; END IF;
  weight_kg := NULLIF(quote_draft->>'pesoKg','')::numeric;
  volume_m3 := NULLIF(quote_draft->>'cubagemM3','')::numeric;
  linear_m := COALESCE(NULLIF(quote_draft->>'linearMeters','')::numeric, 0);
  invoice := COALESCE(NULLIF(quote_draft->>'valorNota','')::numeric,0);
  IF weight_kg IS NULL OR weight_kg <= 0 THEN RAISE EXCEPTION 'INVALID_WEIGHT'; END IF;
  IF volume_m3 IS NULL OR volume_m3 <= 0 THEN RAISE EXCEPTION 'INVALID_VOLUME'; END IF;
  IF linear_m < 0 OR tax_percent IS NULL OR tax_percent < 0 OR tax_percent > 100
     OR insurance_percent IS NULL OR insurance_percent < 0 OR insurance_percent > 100
     OR margin_percent IS NULL OR margin_percent < 0 THEN
    RAISE EXCEPTION 'COST_CONFIG_NOT_FOUND';
  END IF;
  truck := public.erp_validate_fractional_truck_v2(fleet);
  linear_capacity_m := NULLIF(truck->>'linearCapacityM','')::numeric;
  IF linear_m > 0 AND (linear_capacity_m IS NULL OR linear_capacity_m <= 0) THEN
    RAISE EXCEPTION 'LINEAR_CAPACITY_NOT_CONFIGURED';
  END IF;
  operational_volume := volume_m3 * 1.10;
  occupancy_weight := weight_kg / (truck->>'payloadKg')::numeric;
  occupancy_volume := operational_volume / (truck->>'volumeM3')::numeric;
  occupancy_linear := CASE WHEN linear_m > 0 THEN linear_m / linear_capacity_m ELSE 0 END;
  occupancy := greatest(occupancy_weight, occupancy_volume, occupancy_linear);
  memory := jsonb_build_object('peso_real_kg',weight_kg,'cubagem_informada_m3',volume_m3,
    'cubagem_operacional_m3',operational_volume,'comprimento_maior_peca_m',linear_m,
    'capacidade_linear_truck_m',linear_capacity_m,'ocupacao_peso',occupancy_weight,
    'ocupacao_volume',occupancy_volume,'ocupacao_linear',occupancy_linear,
    'ocupacao_aplicada',occupancy);
  IF occupancy > 1 THEN
    RETURN jsonb_build_object('status','NOT_ELIGIBLE_FRACTIONAL',
      'modalidade','FRACIONADO','veiculo_referencia','Truck',
      'regra_id','FRACIONADO_JCN_V2','preco_final',NULL,
      'memoria_interna',memory);
  END IF;
  trip_cost := distance_km * (truck->>'pricePerKm')::numeric;
  allocated_cost := trip_cost * occupancy;
  insurance_cost := invoice * insurance_percent / 100;
  tax_cost := (allocated_cost + insurance_cost) * tax_percent / 100;
  antt_minimum := public.erp_quote_antt_minimum_fractional(fleet, 'Truck', distance_km, tax_percent, margin_percent, occupancy);
  final_value := greatest(antt_minimum, round((allocated_cost + insurance_cost + tax_cost) * (1 + margin_percent / 100), 2));
  memory := memory || jsonb_build_object('custo_viagem_truck',trip_cost,
    'custo_rateado',allocated_cost,'seguro_remessa',insurance_cost,
    'tributos',tax_cost,'preco_antes_margem',allocated_cost + insurance_cost + tax_cost,
    'piso_antt',antt_minimum);
  RETURN jsonb_build_object('status','CALCULADO','modalidade','FRACIONADO',
    'veiculo_referencia','Truck','regra_id','FRACIONADO_JCN_V2',
    'preco_final',final_value,
    'scenario',jsonb_build_object('floor',allocated_cost,'taxes',tax_cost,
      'insurance',insurance_cost,'pgr',0,'tolls',0,'collection',0,
      'minimum',antt_minimum,'total',final_value),
    'memoria_interna',memory);
END $$;

REVOKE ALL ON FUNCTION public.erp_calculate_fractional_truck_v2(jsonb,numeric,jsonb,numeric,numeric,numeric)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.erp_calculate_fractional_truck_v2(jsonb,numeric,jsonb,numeric,numeric,numeric)
  TO authenticated;

-- O usuário confirmou 8 m de comprimento útil para o Truck. Preserva valores
-- já configurados e publica uma nova revisão pelo gatilho da frota.
UPDATE public.erp_fleet_settings f
SET vehicles = (
  SELECT jsonb_agg(
    CASE WHEN v.value->>'name' = 'Truck' AND COALESCE(v.value->>'linearCapacityM','') = ''
      THEN jsonb_set(v.value, '{linearCapacityM}', '8'::jsonb)
      ELSE v.value END ORDER BY v.ordinality)
  FROM jsonb_array_elements(f.vehicles) WITH ORDINALITY v(value, ordinality)
), updated_at = now()
WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements(f.vehicles) v(value)
  WHERE v.value->>'name' = 'Truck' AND COALESCE(v.value->>'linearCapacityM','') = ''
);

NOTIFY pgrst, 'reload schema';
COMMIT;
