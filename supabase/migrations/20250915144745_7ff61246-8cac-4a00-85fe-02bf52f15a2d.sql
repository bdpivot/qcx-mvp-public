-- Add signature_fields column to ndas table to store Signwell field configurations
ALTER TABLE public.ndas 
ADD COLUMN signature_fields JSONB DEFAULT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN public.ndas.signature_fields IS 'JSON array of Signwell field configurations parsed from template signature placeholders';