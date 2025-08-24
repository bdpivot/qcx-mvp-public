-- Add new quote format field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS new_quote_format text;

-- Add provider field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS provider text;

-- Add license_type field to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS license_type text;

-- Update existing products and insert new ones from the spreadsheet
-- First create the new categories for the New Quote Format
INSERT INTO product_categories (name, description, is_active) VALUES
('NOAH Complete Care', 'NOAH Complete Care services', true),
('NOAH Add-Ons', 'NOAH Add-On services', true),
('NOAH Managed Services', 'NOAH Managed Services', true),
('NOAH Endpoint Security', 'NOAH Endpoint Security services', true),
('NOAH Infrastructure Security', 'NOAH Infrastructure Security services', true),
('NOAH Human Risk Defense', 'NOAH Human Risk Defense services', true)
ON CONFLICT (name) DO NOTHING;

-- Get category IDs for mapping
WITH category_mapping AS (
  SELECT 
    name as category_name,
    id as category_id
  FROM product_categories 
  WHERE name IN ('NOAH Complete Care', 'NOAH Add-Ons', 'NOAH Managed Services', 'NOAH Endpoint Security', 'NOAH Infrastructure Security', 'NOAH Human Risk Defense')
)
-- Insert/Update products from the spreadsheet
INSERT INTO products (name, provider, license_type, unit_cost, unit_price, new_quote_format, category_id, is_active, is_managed, is_product, primary_vendor, pricing_model)
VALUES
-- NOAH Complete Care products
('NOAH Complete Care', 'Coopsys', 'per server', NULL, 193.00, 'NOAH Complete Care', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Complete Care'), true, true, true, 'Coopsys', 'per server'),
('Fully Managed IT Services including IT administration', 'Coopsys', 'per user', NULL, 106.15, 'NOAH Complete Care', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Complete Care'), true, true, true, 'Coopsys', 'per user'),
('help desk, virtual CIO, system monitoring, and cybersecurity', 'Coopsys', 'per site', NULL, 193.00, 'NOAH Complete Care', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Complete Care'), true, true, true, 'Coopsys', 'per site'),
('protection. See attached Service Detail Summary for details.', 'Coopsys', 'per user', NULL, 53.08, 'NOAH Complete Care', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Complete Care'), true, true, true, 'Coopsys', 'per user'),

-- NOAH Add-Ons
('Complete Care Plus (25% of devices replaced annually)', 'Coopsys', 'per device', 14.50, 8.33, 'NOAH Add-Ons', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Add-Ons'), true, true, true, 'Coopsys', 'per device'),
('NOAH Cloud Backup - Standard (Local NAS w/Cloud)', 'Axcient', 'per server', 45.00, 150.00, 'NOAH Add-Ons', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Add-Ons'), true, true, true, 'Axcient', 'per server'),
('NOAH ReConnect Internet Failover - Up to 1GB', 'Verizon', 'per site', 9.50, 30.00, 'NOAH Add-Ons', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Add-Ons'), true, true, true, 'Verizon', 'per site'),
('NOAH Business Phone System Support', 'Coopsys', 'per user', 4.00, 15.00, 'NOAH Add-Ons', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Add-Ons'), true, true, true, 'Coopsys', 'per user'),
('NOAH Ticketing (Streamline IT)', 'CW/Manage', 'per account', 50.00, 100.00, 'NOAH Add-Ons', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Add-Ons'), true, true, true, 'CW/Manage', 'per account'),

-- NOAH Managed Services
('NOAH Core Protection Suite', '', 'per device', 7.25, 16.00, 'NOAH Managed Services', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Managed Services'), true, true, true, '', 'per device'),

-- NOAH Endpoint Security
('NOAH remote support and monitoring agent', 'CW/Automate', 'per device', 1.00, 2.00, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'CW/Automate', 'per device'),
('Combined AntiVirus/AntiMalware', 'Huntress', 'per device', 1.80, 5.00, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'Huntress', 'per device'),
('DNS layer security and interactive threat intel', 'Cisco Umbrella', 'per device', 0.95, 3.00, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'Cisco Umbrella', 'per device'),
('Endpoint Detection and Response', 'CW/SentinelOne', 'per device', 3.50, 6.00, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'CW/SentinelOne', 'per device'),
('Patch Management', 'CW/Automate', 'per device', NULL, NULL, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'CW/Automate', 'per device'),
('NOAH Priviliged Access Management (PAM)', 'Microsoft', 'per device', 0.85, 2.00, 'NOAH Endpoint Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Endpoint Security'), true, true, true, 'Microsoft', 'per device'),

-- NOAH Infrastructure Security
('NOAH Email Security', 'Proofpoint', 'per mailbox', 2.48, 5.00, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'Proofpoint', 'per mailbox'),
('NOAH IT Governance and Risk Mitigation', 'Lionguard', 'per device', 0.20, 0.40, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'Lionguard', 'per device'),
('NOAH Backup for Office 365', 'Skykick', 'per mailbox', 2.93, 6.00, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'Skykick', 'per mailbox'),
('NOAH SaaS Application Discovery', 'Auvik', 'per user', 0.85, 5.00, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'Auvik', 'per user'),
('NOAH CSM - 365 Day Log Retention', 'CW/Perch', 'per user', 16.00, 32.00, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'CW/Perch', 'per user'),
('NOAH Firewall, Router & Switch Monitoring', 'Auvik', 'per net device', 6.00, 12.00, 'NOAH Infrastructure Security', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Infrastructure Security'), true, true, true, 'Auvik', 'per net device'),

-- NOAH Human Risk Defense
('NOAH SAFE - Security Awareness Training', 'KnowBe4', 'per user', 0.79, 1.60, 'NOAH Human Risk Defense', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Human Risk Defense'), true, true, true, 'KnowBe4', 'per user'),
('NOAH Dark Web Scanning', 'Darkweb', 'per domain', 27.27, 55.00, 'NOAH Human Risk Defense', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Human Risk Defense'), true, true, true, 'Darkweb', 'per domain'),
('NOAH PassPortal Centralized Password Management', 'Kaseya', 'per user', 1.00, 5.00, 'NOAH Human Risk Defense', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Human Risk Defense'), true, true, true, 'Kaseya', 'per user'),
('NOAH Multi-Factor Authentication (Duo MFA)', 'Duo', 'per user', 2.40, 4.00, 'NOAH Human Risk Defense', (SELECT category_id FROM category_mapping WHERE category_name = 'NOAH Human Risk Defense'), true, true, true, 'Duo', 'per user')

ON CONFLICT (name) DO UPDATE SET
  provider = EXCLUDED.provider,
  license_type = EXCLUDED.license_type,
  unit_cost = EXCLUDED.unit_cost,
  unit_price = EXCLUDED.unit_price,
  new_quote_format = EXCLUDED.new_quote_format,
  category_id = EXCLUDED.category_id,
  primary_vendor = EXCLUDED.primary_vendor,
  pricing_model = EXCLUDED.pricing_model,
  updated_at = now();