-- Add bulk edition products for NOAH Complete Care
INSERT INTO public.products (name, description, category_id, unit_price, unit_cost, margin_percent, is_managed, is_product, is_active, sort_order, microsoft_name, primary_vendor, pricing_model) 
VALUES 
('NOAH Complete Care - 25 Users', 'CC_25U', 
 (SELECT id FROM product_categories WHERE name = 'Managed Security Services' LIMIT 1), 
 4250.00, 2975.00, 30.18, true, true, true, 1, null, 'Cooperative Systems', 'monthly'),
('NOAH Complete Care - 50 Users', 'CC_50U', 
 (SELECT id FROM product_categories WHERE name = 'Managed Security Services' LIMIT 1), 
 8375.00, 5862.50, 30.03, true, true, true, 2, null, 'Cooperative Systems', 'monthly'),
('NOAH Complete Care - 100 Users', 'CC_100U', 
 (SELECT id FROM product_categories WHERE name = 'Managed Security Services' LIMIT 1), 
 16500.00, 11550.00, 30.00, true, true, true, 3, null, 'Cooperative Systems', 'monthly'),
('NOAH Complete Care - 250 Users', 'CC_250U', 
 (SELECT id FROM product_categories WHERE name = 'Managed Security Services' LIMIT 1), 
 40875.00, 28612.50, 30.03, true, true, true, 4, null, 'Cooperative Systems', 'monthly'),
('NOAH Complete Care - 500 Users', 'CC_500U', 
 (SELECT id FROM product_categories WHERE name = 'Managed Security Services' LIMIT 1), 
 80625.00, 56437.50, 30.00, true, true, true, 5, null, 'Cooperative Systems', 'monthly');

-- Update sort order to prioritize NOAH Complete Care
UPDATE public.products SET sort_order = 0 WHERE name LIKE 'NOAH Complete Care%';