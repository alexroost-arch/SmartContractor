-- Kopeeri Standardtegevused objektist Päevalille 19 (ainult kui kataloog on tühi).
-- Objektispetsiifilised väljad (asukoht, paigaldus, garantii) jäetakse välja.

INSERT INTO standard_systems (evs_code, category, is_on_land, is_in_building, source_system_id)
SELECT s.evs_code, s.category, s.is_on_land, s.is_in_building, s.system_id
FROM systems s
WHERE s.property_name = 'Päevalille 19'
  AND NOT EXISTS (SELECT 1 FROM standard_systems LIMIT 1)
ORDER BY s.evs_code, s.system_id;

INSERT INTO standard_device_types (standard_system_id, device_type, source_type_id)
SELECT ss.standard_system_id, dt.device_type, dt.type_id
FROM device_types dt
JOIN systems s ON s.system_id = dt.system_id
JOIN standard_systems ss ON ss.source_system_id = s.system_id
WHERE s.property_name = 'Päevalille 19'
  AND NOT EXISTS (
    SELECT 1 FROM standard_device_types LIMIT 1
  )
ORDER BY dt.type_id;

INSERT INTO standard_device_subtypes (standard_type_id, subtype_name, source_subtype_id)
SELECT sdt.standard_type_id, ds.subtype_name, ds.subtype_id
FROM device_subtypes ds
JOIN standard_device_types sdt ON sdt.source_type_id = ds.type_id
WHERE NOT EXISTS (
  SELECT 1 FROM standard_device_subtypes LIMIT 1
)
ORDER BY ds.subtype_id;

INSERT INTO standard_device_parameter_values (standard_type_id, parameter_id, parameter_value)
SELECT sdt.standard_type_id, dpv.parameter_id, dpv.parameter_value
FROM device_parameter_values dpv
JOIN device_parameters dp ON dp.parameter_id = dpv.parameter_id
JOIN standard_device_types sdt ON sdt.source_type_id = dpv.type_id
WHERE LOWER(dp.parameter_name) NOT IN (
  'seadme asukoht',
  'paigaldamise kuupäev',
  'garantii kuupäev'
)
  AND NOT EXISTS (
    SELECT 1 FROM standard_device_parameter_values LIMIT 1
  );

INSERT INTO standard_maintenance (
  standard_type_id,
  standard_subtype_id,
  activity_id,
  frequency_id,
  source_mf_id
)
SELECT
  sdt.standard_type_id,
  sds.standard_subtype_id,
  mf.activity_id,
  mf.frequency_id,
  mf.id
FROM maintenance_frequency mf
JOIN standard_device_types sdt ON sdt.source_type_id = mf.type_id
LEFT JOIN standard_device_subtypes sds ON sds.source_subtype_id = mf.subtype_id
WHERE NOT EXISTS (
  SELECT 1 FROM standard_maintenance LIMIT 1
)
ORDER BY mf.id;
