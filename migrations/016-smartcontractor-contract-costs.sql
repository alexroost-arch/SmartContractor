ALTER TABLE contracts
  ADD COLUMN total_cost DECIMAL(15, 2) DEFAULT NULL AFTER status;

ALTER TABLE Contract_Service
  ADD COLUMN service_cost DECIMAL(15, 2) DEFAULT NULL AFTER end_date;

UPDATE Contract_Service cs
JOIN maintenance_frequency mf ON mf.id = cs.maintenance_frequency_id
JOIN frequency f ON f.frequency_id = mf.frequency_id
SET cs.service_cost = (
  CASE
    WHEN LOWER(f.frequency_name) LIKE '%24/7%' THEN 890.00
    WHEN LOWER(f.frequency_name) LIKE '%52 x%' THEN 45.00
    WHEN LOWER(f.frequency_name) LIKE '%12 x%' THEN 78.00
    WHEN LOWER(f.frequency_name) LIKE '%4 x%' THEN 215.00
    WHEN LOWER(f.frequency_name) LIKE '%2 x%' THEN 185.00
    WHEN LOWER(f.frequency_name) LIKE '%1 x kuus%' THEN 95.00
    WHEN LOWER(f.frequency_name) LIKE '%1 x aastas%' THEN 395.00
    WHEN LOWER(f.frequency_name) LIKE '%5 aasta%' THEN 650.00
    WHEN LOWER(f.frequency_name) LIKE '%pidev%' THEN 1200.00
    ELSE 165.00
  END
  + ((cs.contract_service_id % 7) * 12.50)
);

UPDATE contracts c
SET c.total_cost = (
  SELECT COALESCE(SUM(cs.service_cost), 0)
  FROM Contract_Service cs
  WHERE cs.contract_id = c.contract_id
);
