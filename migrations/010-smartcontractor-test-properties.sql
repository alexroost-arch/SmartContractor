INSERT INTO Landlord (name, contact_info, address) VALUES
('Baltic Property OÜ', '+372 612 3456, haldus@balticproperty.ee', 'Narva mnt 7, 10117 Tallinn');

INSERT INTO Zoning (zoning_type) VALUES
('Elamumaa'),
('Ärimaa'),
('Segafunktsionaalne');

INSERT INTO OwnershipRelation (relation_type) VALUES
('Owner'),
('Tenant');

INSERT INTO BuildingFunction (function_name) VALUES
('Eluhoone'),
('Büroohoone'),
('Parkla'),
('Garaaž'),
('Katlamaja'),
('Abihoone');

INSERT INTO Property (property_name, landlord_id, value, acquisition_year, group_name) VALUES
('Päevalille 19', 1, 2450000.00, 2018, 'Premium'),
('Kastani 7', 1, 980000.00, 2020, 'Basic'),
('Ranna pst 12', 1, 620000.00, 2015, 'Lite');

INSERT INTO Location (street, street_2, postal_code, city, county, country) VALUES
('Päevalille tn', '19', '10149', 'Tallinn', 'Harjumaa', 'Eesti'),
('Kastani tn', '7', '51005', 'Tartu', 'Tartumaa', 'Eesti'),
('Ranna pst', '12', '80012', 'Pärnu', 'Pärnumaa', 'Eesti');

INSERT INTO Land (
  property_name, location_id, registry_number, street, street_2, postal_code, city, county, country,
  ownership_relation_id, zoning_id, planning_status, immovable_size, parking_spaces, primary_immovable
) VALUES
('Päevalille 19', 1, '7845123', 'Päevalille tn', '19', '10149', 'Tallinn', 'Harjumaa', 'Eesti', 1, 1, 'Kehtiv detailplaneering Kesklinn', 3200.00, 18, 1),
('Kastani 7', 2, '5521098', 'Kastani tn', '7', '51005', 'Tartu', 'Tartumaa', 'Eesti', 1, 3, 'Kehtiv üldplaneering Kesklinn', 1850.00, 8, 1),
('Ranna pst 12', 3, '9011442', 'Ranna pst', '12', '80012', 'Pärnu', 'Pärnumaa', 'Eesti', 1, 2, 'Kehtiv detailplaneering Rannarajoon', 2100.00, 12, 1);

INSERT INTO Building (
  property_name, building_name, asset_type, gross_area, net_space, number_of_floors,
  parking_spaces, construction_year, renovation_year, accounting_code
) VALUES
('Päevalille 19', 'Eluhoone A', 'building', 1840.00, 1620.00, 5, 0, 1985, 2019, 'PROP-PAE-01'),
('Päevalille 19', 'Maa-alune parkla', 'structure', 420.00, 420.00, 1, 18, 2019, 2019, 'PROP-PAE-P1'),
('Kastani 7', 'Korterelamu', 'building', 920.00, 810.00, 3, 0, 1978, 2021, 'PROP-KAS-01'),
('Kastani 7', 'Garaažikompleks', 'structure', 180.00, 180.00, 1, 8, 2005, 2018, 'PROP-KAS-G1'),
('Ranna pst 12', 'Peahoone', 'building', 540.00, 470.00, 2, 4, 1968, 2017, 'PROP-RAN-01'),
('Ranna pst 12', 'Abihoone', 'building', 120.00, 95.00, 1, 0, 1972, 2010, 'PROP-RAN-02'),
('Ranna pst 12', 'Katlamaja', 'structure', 85.00, 85.00, 1, 0, 1980, 2015, 'PROP-RAN-K1');

INSERT INTO BuildingFunctionAssignment (building_id, building_function_id) VALUES
(1, 1),
(2, 3),
(3, 1),
(4, 4),
(5, 2),
(6, 6),
(7, 5);

INSERT INTO PersonRoles (role_name) VALUES
('Haldur'),
('Omaniku esindaja'),
('Tehniline hooldus');

INSERT INTO Persons (name, email, phone, address) VALUES
('Mart Kask', 'mart.kask@balticproperty.ee', '+372 5123 4567', 'Päevalille tn 19, Tallinn'),
('Liis Tamm', 'liis.tamm@balticproperty.ee', '+372 5234 5678', 'Kastani tn 7, Tartu'),
('Jüri Saar', 'juri.saar@balticproperty.ee', '+372 5345 6789', 'Ranna pst 12, Pärnu');

INSERT INTO PropertyPersons (person_role_id, person_id, property_name) VALUES
(1, 1, 'Päevalille 19'),
(2, 1, 'Päevalille 19'),
(1, 2, 'Kastani 7'),
(3, 2, 'Kastani 7'),
(1, 3, 'Ranna pst 12'),
(2, 3, 'Ranna pst 12');
