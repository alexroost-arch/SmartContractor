-- Permissions for split standard catalog views:
-- Standardsüsteemid (technical tree) + Standardtegevused (activity hierarchy).

INSERT INTO permissions (`key`, name, category)
SELECT 'sm-standard-systems.view', 'View Standardsüsteemid', 'Pages'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE `key` = 'sm-standard-systems.view');

INSERT INTO permissions (`key`, name, category)
SELECT 'sm-standard-activities.view', 'View Standardtegevused', 'Pages'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE `key` = 'sm-standard-activities.view');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.`key` IN ('sm-standard-systems.view', 'sm-standard-activities.view')
WHERE r.name = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
