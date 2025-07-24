-- Insert default quote templates
INSERT INTO public.quote_templates (name, description, category, default_values, template_items) VALUES
(
  'Small Business Starter',
  'Complete package for small businesses (10-25 users)',
  'small-business',
  '{"users": 20, "devices": 20, "sites": 1, "lightUserPercent": 30}',
  '[
    {
      "category": "NOAH Complete Care",
      "productName": "NOAH Complete Care - Per User",
      "quantity": 20,
      "unitPrice": 150.00,
      "unitCost": 100.00,
      "description": "Comprehensive managed services per user"
    },
    {
      "category": "Microsoft",
      "productName": "Microsoft 365 Business Premium",
      "quantity": 20,
      "unitPrice": 22.00,
      "unitCost": 17.60,
      "description": "Microsoft 365 Business Premium license"
    },
    {
      "category": "NOAH Products",
      "productName": "NOAH Security Suite",
      "quantity": 20,
      "unitPrice": 45.00,
      "unitCost": 25.00,
      "description": "Advanced security package"
    }
  ]'
),
(
  'Enterprise Package',
  'Comprehensive solution for medium to large businesses (50+ users)',
  'enterprise',
  '{"users": 100, "devices": 120, "sites": 2, "lightUserPercent": 25}',
  '[
    {
      "category": "NOAH Complete Care",
      "productName": "NOAH Complete Care - Per User",
      "quantity": 100,
      "unitPrice": 140.00,
      "unitCost": 95.00,
      "description": "Enterprise managed services per user"
    },
    {
      "category": "Microsoft",
      "productName": "Microsoft 365 E3",
      "quantity": 100,
      "unitPrice": 36.00,
      "unitCost": 28.80,
      "description": "Microsoft 365 E3 license"
    },
    {
      "category": "NOAH Products",
      "productName": "NOAH Security Suite",
      "quantity": 100,
      "unitPrice": 42.00,
      "unitCost": 23.00,
      "description": "Enterprise security package"
    },
    {
      "category": "NOAH Products",
      "productName": "NOAH Backup Solution",
      "quantity": 100,
      "unitPrice": 25.00,
      "unitCost": 15.00,
      "description": "Enterprise backup solution"
    },
    {
      "category": "Hardware",
      "productName": "Dell OptiPlex Desktop",
      "quantity": 20,
      "unitPrice": 750.00,
      "unitCost": 575.00,
      "description": "Business desktop computers"
    }
  ]'
),
(
  'Microsoft Licensing Only',
  'Microsoft products and licensing package',
  'microsoft',
  '{"users": 50, "devices": 50, "sites": 1, "lightUserPercent": 20}',
  '[
    {
      "category": "Microsoft",
      "productName": "Microsoft 365 Business Premium",
      "quantity": 30,
      "unitPrice": 22.00,
      "unitCost": 17.60,
      "description": "Microsoft 365 Business Premium license"
    },
    {
      "category": "Microsoft",
      "productName": "Microsoft 365 E3",
      "quantity": 20,
      "unitPrice": 36.00,
      "unitCost": 28.80,
      "description": "Microsoft 365 E3 license"
    }
  ]'
),
(
  'Managed Services Focus',
  'Pure managed services package without licensing',
  'managed-services',
  '{"users": 75, "devices": 85, "sites": 1, "lightUserPercent": 35}',
  '[
    {
      "category": "NOAH Complete Care",
      "productName": "NOAH Complete Care - Per User",
      "quantity": 75,
      "unitPrice": 145.00,
      "unitCost": 98.00,
      "description": "Comprehensive managed services per user"
    },
    {
      "category": "NOAH Products",
      "productName": "NOAH Security Suite",
      "quantity": 75,
      "unitPrice": 40.00,
      "unitCost": 22.00,
      "description": "Advanced security package"
    },
    {
      "category": "NOAH Products",
      "productName": "NOAH Backup Solution",
      "quantity": 75,
      "unitPrice": 22.00,
      "unitCost": 13.00,
      "description": "Enterprise backup solution"
    },
    {
      "category": "Professional Services",
      "productName": "Network Assessment",
      "quantity": 1,
      "unitPrice": 2500.00,
      "unitCost": 1500.00,
      "description": "One-time comprehensive network evaluation"
    }
  ]'
);