-- A primeira frota salva pelo administrador publica o motor fracionado V2.
-- A tarifa e as capacidades vêm da frota salva, sem criar preços comerciais.
BEGIN;

CREATE OR REPLACE FUNCTION public.erp_revise_fractional_truck_after_fleet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE prior_config jsonb; truck jsonb; revision uuid;
BEGIN
  SELECT r.config INTO prior_config FROM public.erp_fractional_truck_active a
    JOIN public.erp_fractional_truck_revisions r ON r.id = a.revision_id WHERE a.id = 1;
  prior_config := COALESCE(prior_config, '{"rule_id":"FRACIONADO_JCN_V2"}'::jsonb);
  IF prior_config->>'rule_id' = 'FRACIONADO_JCN_V2' THEN
    truck := public.erp_validate_fractional_truck_v2(NEW.vehicles);
    IF COALESCE(NULLIF(truck->>'linearCapacityM','')::numeric,0) <= 0 THEN
      RAISE EXCEPTION 'LINEAR_CAPACITY_NOT_CONFIGURED';
    END IF;
  ELSE
    truck := public.erp_validate_fractional_truck_config(prior_config, NEW.vehicles);
  END IF;
  INSERT INTO public.erp_fractional_truck_revisions(config,fleet,created_by)
    VALUES (prior_config, jsonb_build_array(jsonb_build_object('name','Truck',
      'payloadKg',truck->'payloadKg','volumeM3',truck->'volumeM3',
      'pricePerKm',truck->'pricePerKm','linearCapacityM',truck->'linearCapacityM',
      'active',COALESCE(truck->'active','true'::jsonb))),
      NEW.updated_by) RETURNING id INTO revision;
  INSERT INTO public.erp_fractional_truck_active(id,revision_id) VALUES (1,revision)
    ON CONFLICT (id) DO UPDATE SET revision_id = EXCLUDED.revision_id;
  RETURN NEW;
END $$;

CREATE TRIGGER erp_publish_fractional_truck_after_fleet_insert AFTER INSERT
  ON public.erp_fleet_settings FOR EACH ROW
  EXECUTE FUNCTION public.erp_revise_fractional_truck_after_fleet();

COMMIT;
