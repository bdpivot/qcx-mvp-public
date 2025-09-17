-- Add minutes_per_month field to products table for effort tracking
ALTER TABLE public.products 
ADD COLUMN minutes_per_month integer DEFAULT 0;

-- Add index for better performance on filtering
CREATE INDEX idx_products_provider ON public.products(provider);
CREATE INDEX idx_products_pricing_model ON public.products(pricing_model);

-- Insert comprehensive rate sheet data from PricingCalculator
INSERT INTO public.products (name, category_id, unit_cost, unit_price, pricing_model, provider, description, new_quote_format, is_active, minutes_per_month) VALUES 
-- NOAH Complete Care
('NOAH Complete Care - Server', (SELECT id FROM product_categories WHERE name = 'NOAH Complete Care' LIMIT 1), 71.48, 193.00, 'per server', 'NOAH', 'Comprehensive managed services for servers', 'NOAH Complete Care', true, 240),
('NOAH Complete Care - User', (SELECT id FROM product_categories WHERE name = 'NOAH Complete Care' LIMIT 1), 39.31, 106.15, 'per user', 'NOAH', 'Complete user support and management', 'NOAH Complete Care', true, 45),
('NOAH Complete Care - Site', (SELECT id FROM product_categories WHERE name = 'NOAH Complete Care' LIMIT 1), 71.48, 193.00, 'per site', 'NOAH', 'Full site management and support', 'NOAH Complete Care', true, 180),
('NOAH Complete Care - User (low use)', (SELECT id FROM product_categories WHERE name = 'NOAH Complete Care' LIMIT 1), 19.66, 53.08, 'per user (low use)', 'NOAH', 'Reduced support for low-usage users', 'NOAH Complete Care', true, 20),

-- NOAH Core Protection Suite  
('NOAH Core Protection Suite', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 7.25, 16.00, 'per device', 'NOAH', 'Core endpoint protection and security', 'NOAH Endpoint Security', true, 15),
('NOAH Email Security', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 2.48, 5.00, 'per mailbox', 'NOAH', 'Advanced email threat protection', 'NOAH Email Security', true, 5),
('NOAH IT Governance and Risk Mitigation', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 0.20, 0.40, 'per device', 'NOAH', 'IT governance and compliance monitoring', 'NOAH Managed Services', true, 2),
('NOAH Backup for Office 365', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 2.93, 6.00, 'per mailbox', 'NOAH', 'Office 365 data backup and recovery', 'NOAH Infrastructure Security', true, 8),
('NOAH SAFE - Security Awareness Training', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 0.79, 1.60, 'per user', 'NOAH', 'Security awareness and phishing training', 'NOAH Security Training', true, 10),
('NOAH SaaS Application Discovery', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 0.85, 5.00, 'per user', 'NOAH', 'SaaS application discovery and management', 'NOAH SaaS Management', true, 3),
('NOAH Dark Web Scanning', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 27.27, 55.00, 'per domain', 'NOAH', 'Dark web monitoring for compromised data', 'NOAH Threat Intelligence', true, 30),
('NOAH Cloud Backup - (Local NAS w/Cloud)', (SELECT id FROM product_categories WHERE name = 'NOAH Core Protection Suite' LIMIT 1), 45.00, 150.00, 'per server', 'NOAH', 'Hybrid cloud backup solution', 'NOAH Backup Services', true, 60),

-- Microsoft Products
('Microsoft Exchange Online (Plan 1)', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 3.84, 4.80, 'per mailbox', 'Microsoft', 'Basic email and calendar services', 'Microsoft 365', true, 2),
('Microsoft Exchange Online (Plan 2)', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 7.68, 9.60, 'per mailbox', 'Microsoft', 'Advanced email with archiving and compliance', 'Microsoft 365', true, 3),
('Microsoft 365 Business Basic', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 5.76, 7.20, 'per user', 'Microsoft', 'Web and mobile versions of Office apps', 'Microsoft 365', true, 5),
('Microsoft 365 Business Standard', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 12.00, 15.00, 'per mailbox', 'Microsoft', 'Desktop Office apps plus email', 'Microsoft 365', true, 8),
('Microsoft 365 Business Premium', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 21.12, 26.40, 'per mailbox', 'Microsoft', 'Complete business productivity suite', 'Microsoft 365', true, 12),
('Microsoft 365 E3', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 34.56, 43.20, 'per mailbox', 'Microsoft', 'Enterprise-grade productivity and security', 'Microsoft 365', true, 20),
('Microsoft Teams Rooms Pro', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 38.40, 48.00, 'per user', 'Microsoft', 'Advanced meeting room technology', 'Microsoft 365', true, 15),
('Office 365 Extra File Storage', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 0.19, 0.24, 'per GB', 'Microsoft', 'Additional cloud storage', 'Microsoft 365', true, 1),
('Microsoft Project Plan 3', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 28.80, 36.00, 'per user', 'Microsoft', 'Advanced project management tools', 'Microsoft 365', true, 10),
('Microsoft Visio Online Plan 2', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 14.40, 18.00, 'per user', 'Microsoft', 'Professional diagramming software', 'Microsoft 365', true, 5),
('Microsoft Power BI Pro', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 9.60, 12.00, 'per user', 'Microsoft', 'Business analytics and reporting', 'Microsoft 365', true, 8),
('Microsoft Power BI Premium', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 19.20, 24.00, 'per user', 'Microsoft', 'Enterprise-scale analytics platform', 'Microsoft 365', true, 15),
('Microsoft Azure Active Directory Premium P1', (SELECT id FROM product_categories WHERE name = 'Microsoft Products' LIMIT 1), 5.76, 7.20, 'per user', 'Microsoft', 'Identity and access management', 'Microsoft 365', true, 5)

ON CONFLICT (id) DO NOTHING;