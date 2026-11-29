-- Õigus EVS 807 / Standardtegevused vaatele
INSERT INTO permissions (`key`, name, category)
SELECT 'sm-evs.view', 'View EVS 807 koodid', 'Pages'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE `key` = 'sm-evs.view');
