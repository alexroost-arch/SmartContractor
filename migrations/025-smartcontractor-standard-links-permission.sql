INSERT INTO permissions (`key`, name, category)
SELECT 'sm-standard-links.view', 'View Standardseosed', 'Pages'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE `key` = 'sm-standard-links.view');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.`key` = 'sm-standard-links.view'
WHERE r.name = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
