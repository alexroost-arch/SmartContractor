UPDATE Landlord SET
  name = 'Baltic Property OÜ',
  contact_info = '+372 612 3456, haldus@balticproperty.ee',
  address = 'Narva mnt 7, 10117 Tallinn'
WHERE landlord_id = 1;

UPDATE Location SET
  street = 'Päevalille tn', street_2 = '19', postal_code = '10149', city = 'Tallinn', county = 'Harjumaa', country = 'Eesti'
WHERE location_id = 1;

UPDATE Location SET
  street = 'Kastani tn', street_2 = '7', postal_code = '51005', city = 'Tartu', county = 'Tartumaa', country = 'Eesti'
WHERE location_id = 2;

UPDATE Location SET
  street = 'Ranna pst', street_2 = '12', postal_code = '80012', city = 'Pärnu', county = 'Pärnumaa', country = 'Eesti'
WHERE location_id = 3;

UPDATE Land SET
  planning_status = 'Kehtiv detailplaneering Kesklinn'
WHERE property_name = 'Päevalille 19';

UPDATE Land SET
  planning_status = 'Kehtiv üldplaneering Kesklinn'
WHERE property_name = 'Kastani 7';

UPDATE Land SET
  planning_status = 'Kehtiv detailplaneering Rannarajoon'
WHERE property_name = 'Ranna pst 12';

UPDATE Building SET renovation_year = 2019
WHERE property_name = 'Päevalille 19' AND building_name = 'Maa-alune parkla' AND renovation_year IS NULL;

UPDATE Building SET renovation_year = 2018
WHERE property_name = 'Kastani 7' AND building_name = 'Garaažikompleks' AND renovation_year IS NULL;

UPDATE Building SET renovation_year = 2010, parking_spaces = 0
WHERE property_name = 'Ranna pst 12' AND building_name = 'Abihoone';

UPDATE Building SET parking_spaces = 4
WHERE property_name = 'Ranna pst 12' AND building_name = 'Peahoone';
