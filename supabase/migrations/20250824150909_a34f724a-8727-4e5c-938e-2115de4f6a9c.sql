-- Update products with NULL new_quote_format based on their names and categories
UPDATE products 
SET new_quote_format = CASE 
  WHEN name LIKE '%NOAH%' AND (name LIKE '%Core%' OR name LIKE '%Complete%') THEN 'NOAH Complete Care'
  WHEN name LIKE '%NOAH%' AND (name LIKE '%Email%' OR name LIKE '%Security%' OR name LIKE '%Protection%') THEN 'NOAH Endpoint Security'
  WHEN name LIKE '%NOAH%' AND (name LIKE '%Backup%' OR name LIKE '%Cloud%') THEN 'NOAH Infrastructure Security'
  WHEN name LIKE '%NOAH%' AND (name LIKE '%Training%' OR name LIKE '%SAFE%' OR name LIKE '%Awareness%') THEN 'NOAH Human Risk Defense'
  WHEN name LIKE '%NOAH%' AND (name LIKE '%ReConnect%' OR name LIKE '%Failover%' OR name LIKE '%Internet%') THEN 'NOAH Add-Ons'
  WHEN name LIKE '%NOAH%' THEN 'NOAH Managed Services'
  WHEN name LIKE '%Assessment%' OR name LIKE '%Network%' THEN 'NOAH Add-Ons'
  ELSE 'NOAH Managed Services'
END
WHERE new_quote_format IS NULL;