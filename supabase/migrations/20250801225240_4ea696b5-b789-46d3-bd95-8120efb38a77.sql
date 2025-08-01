-- Remove unused product categories
DELETE FROM product_categories 
WHERE name IN (
  'Communication',
  'Other Additions', 
  'Security',
  'Backup',
  'Network',
  'Microsoft',
  'Hardware'
);