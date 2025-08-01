-- Insert NOAH products with abbreviations
INSERT INTO public.products (name, description, microsoft_name, primary_vendor, pricing_model, category_id, unit_cost, unit_price, margin_percent, is_managed, is_product, is_active) 
VALUES 
('NOAH Complete Care - Server', 'CC_SRV', 'NOAH Complete Care - Server', 'NOAH', 'per server', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Complete Care - User', 'CC_USR', 'NOAH Complete Care - User', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Complete Care - Site', 'CC_STE', 'NOAH Complete Care - Site', 'NOAH', 'per site', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Complete Care - User (low use)', 'CC_USL', 'NOAH Complete Care - User (low use)', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Core Protection Suite', 'CPS', 'NOAH Core Protection Suite', 'NOAH', 'per device', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Email Security', 'NES', 'NOAH Email Security', 'NOAH', 'per mailbox', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH IT Governance and Risk Mitigation', 'ITG', 'NOAH IT Governance and Risk Mitigation', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Backup for Office 365', 'NBO', 'NOAH Backup for Office 365', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Backup' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH SAFE - Security Awareness Training', 'SAFE', 'NOAH SAFE - Security Awareness Training', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH SaaS Application Discovery', 'NSD', 'NOAH SaaS Application Discovery', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Dark Web Scanning', 'DWS', 'NOAH Dark Web Scanning', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Cloud Backup - (Local NAS w/Cloud)', 'NCB', 'NOAH Cloud Backup - (Local NAS w/Cloud)', 'NOAH', 'per GB', (SELECT id FROM product_categories WHERE name = 'Backup' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH ReConnect Internet Failover - Up to 1GB', 'NRC', 'NOAH ReConnect Internet Failover - Up to 1GB', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Network' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Business Phone System Support', 'NBP', 'NOAH Business Phone System Support', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Communication' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH CSM - 365 Day Log Retention', 'CSM', 'NOAH CSM - 365 Day Log Retention', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH PassPortal Centralized Password Management', 'NPM', 'NOAH PassPortal Centralized Password Management', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Multi-Factor Authentication (Duo MFA)', 'MFA', 'NOAH Multi-Factor Authentication (Duo MFA)', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Priviliged Access Management (PAM)', 'PAM', 'NOAH Priviliged Access Management (PAM)', 'NOAH', 'per user', (SELECT id FROM product_categories WHERE name = 'Security' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Ticketing (Streamline IT)', 'NTK', 'NOAH Ticketing (Streamline IT)', 'NOAH', 'monthly', (SELECT id FROM product_categories WHERE name = 'Managed Services' LIMIT 1), 0, 0, 0, true, true, true),
('NOAH Firewall, Router & Switch Monitoring', 'FRS', 'NOAH Firewall, Router & Switch Monitoring', 'NOAH', 'per device', (SELECT id FROM product_categories WHERE name = 'Network' LIMIT 1), 0, 0, 0, true, true, true);

-- Create missing categories if they don't exist
INSERT INTO public.product_categories (name, description, is_active) 
VALUES 
('Security', 'Security and compliance services', true),
('Backup', 'Data backup and recovery services', true),
('Network', 'Network infrastructure and monitoring', true),
('Communication', 'Business communication solutions', true)
ON CONFLICT DO NOTHING;