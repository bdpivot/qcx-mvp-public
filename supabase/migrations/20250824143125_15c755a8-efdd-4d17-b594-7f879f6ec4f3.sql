-- Add new quote format field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS new_quote_format text;

-- Add provider field to products table  
ALTER TABLE products ADD COLUMN IF NOT EXISTS provider text;

-- Add license_type field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS license_type text;

-- First create the new categories for the New Quote Format
INSERT INTO product_categories (name, description, is_active) VALUES
('NOAH Complete Care', 'NOAH Complete Care services', true),
('NOAH Add-Ons', 'NOAH Add-On services', true), 
('NOAH Managed Services', 'NOAH Managed Services', true),
('NOAH Endpoint Security', 'NOAH Endpoint Security services', true),
('NOAH Infrastructure Security', 'NOAH Infrastructure Security services', true),
('NOAH Human Risk Defense', 'NOAH Human Risk Defense services', true)
ON CONFLICT (name) DO NOTHING;

-- Insert new products from the spreadsheet (no conflict resolution since we're using new names)
INSERT INTO products (name, provider, license_type, unit_cost, unit_price, new_quote_format, category_id, is_active, is_managed, is_product, primary_vendor, pricing_model) 
SELECT 
  vals.name,
  vals.provider,
  vals.license_type,
  vals.unit_cost,
  vals.unit_price,
  vals.new_quote_format,
  pc.id as category_id,
  true,
  true,
  true,
  vals.provider,
  vals.license_type
FROM (VALUES
  -- NOAH Complete Care products
  ('NOAH Complete Care - Server', 'Coopsys', 'per server', NULL, 193.00, 'NOAH Complete Care'),
  ('NOAH Complete Care - User', 'Coopsys', 'per user', NULL, 106.15, 'NOAH Complete Care'),
  ('NOAH Complete Care - Site', 'Coopsys', 'per site', NULL, 193.00, 'NOAH Complete Care'),
  ('NOAH Complete Care - Base User', 'Coopsys', 'per user', NULL, 53.08, 'NOAH Complete Care'),
  
  -- NOAH Add-Ons
  ('Complete Care Plus (25% replacement)', 'Coopsys', 'per device', 14.50, 8.33, 'NOAH Add-Ons'),
  ('NOAH Cloud Backup - Standard', 'Axcient', 'per server', 45.00, 150.00, 'NOAH Add-Ons'),
  ('NOAH ReConnect Internet Failover', 'Verizon', 'per site', 9.50, 30.00, 'NOAH Add-Ons'),
  ('NOAH Business Phone Support', 'Coopsys', 'per user', 4.00, 15.00, 'NOAH Add-Ons'),
  ('NOAH Ticketing System', 'CW/Manage', 'per account', 50.00, 100.00, 'NOAH Add-Ons'),
  
  -- NOAH Managed Services  
  ('NOAH Core Protection Suite', '', 'per device', 7.25, 16.00, 'NOAH Managed Services'),
  
  -- NOAH Endpoint Security
  ('NOAH Remote Monitoring Agent', 'CW/Automate', 'per device', 1.00, 2.00, 'NOAH Endpoint Security'),
  ('NOAH AntiVirus/AntiMalware', 'Huntress', 'per device', 1.80, 5.00, 'NOAH Endpoint Security'),
  ('NOAH DNS Security', 'Cisco Umbrella', 'per device', 0.95, 3.00, 'NOAH Endpoint Security'),
  ('NOAH Endpoint Detection Response', 'CW/SentinelOne', 'per device', 3.50, 6.00, 'NOAH Endpoint Security'),
  ('NOAH Patch Management', 'CW/Automate', 'per device', NULL, NULL, 'NOAH Endpoint Security'),
  ('NOAH Privileged Access Management', 'Microsoft', 'per device', 0.85, 2.00, 'NOAH Endpoint Security'),
  
  -- NOAH Infrastructure Security
  ('NOAH Email Security', 'Proofpoint', 'per mailbox', 2.48, 5.00, 'NOAH Infrastructure Security'),
  ('NOAH IT Governance Risk', 'Lionguard', 'per device', 0.20, 0.40, 'NOAH Infrastructure Security'),
  ('NOAH Office 365 Backup', 'Skykick', 'per mailbox', 2.93, 6.00, 'NOAH Infrastructure Security'),
  ('NOAH SaaS App Discovery', 'Auvik', 'per user', 0.85, 5.00, 'NOAH Infrastructure Security'),
  ('NOAH CSM Log Retention', 'CW/Perch', 'per user', 16.00, 32.00, 'NOAH Infrastructure Security'),
  ('NOAH Network Device Monitor', 'Auvik', 'per net device', 6.00, 12.00, 'NOAH Infrastructure Security'),
  
  -- NOAH Human Risk Defense
  ('NOAH Security Awareness Training', 'KnowBe4', 'per user', 0.79, 1.60, 'NOAH Human Risk Defense'),
  ('NOAH Dark Web Monitoring', 'Darkweb', 'per domain', 27.27, 55.00, 'NOAH Human Risk Defense'),
  ('NOAH Password Management', 'Kaseya', 'per user', 1.00, 5.00, 'NOAH Human Risk Defense'),
  ('NOAH Multi-Factor Auth', 'Duo', 'per user', 2.40, 4.00, 'NOAH Human Risk Defense')
) AS vals(name, provider, license_type, unit_cost, unit_price, new_quote_format)
JOIN product_categories pc ON pc.name = vals.new_quote_format;