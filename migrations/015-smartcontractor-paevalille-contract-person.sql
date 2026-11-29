INSERT INTO Persons (name, email, phone, address)
SELECT 'Nordic Facility Services OÜ', 'lepingud@nordicfacility.ee', '+372 655 1200', 'Valukoja 8, 11415 Tallinn'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM Persons WHERE email = 'lepingud@nordicfacility.ee'
);

INSERT INTO PropertyPersons (person_role_id, person_id, property_name)
SELECT 3, pe.person_id, 'Päevalille 19'
FROM Persons pe
WHERE pe.email = 'lepingud@nordicfacility.ee'
AND NOT EXISTS (
  SELECT 1 FROM PropertyPersons pp
  WHERE pp.property_name = 'Päevalille 19'
    AND pp.person_id = pe.person_id
    AND pp.person_role_id = 3
);
