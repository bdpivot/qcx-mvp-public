-- First, move products from categories we want to delete to appropriate existing categories
-- Move Microsoft products to "Microsoft Additions" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'Microsoft Additions')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Microsoft');

-- Move Hardware products to "Other" category  
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'Other')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Hardware');

-- Move Communication products to "Other" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'Other')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Communication');

-- Move Security products to "NOAH Core Protection Suite" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Security');

-- Move Backup products to "NOAH Core Protection Suite" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Backup');

-- Move Network products to "Other" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'Other')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Network');

-- Move Other Additions products to "Other" category
UPDATE products 
SET category_id = (SELECT id FROM product_categories WHERE name = 'Other')
WHERE category_id = (SELECT id FROM product_categories WHERE name = 'Other Additions');

-- Now remove the unused product categories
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