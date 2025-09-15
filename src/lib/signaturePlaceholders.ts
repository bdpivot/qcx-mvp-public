import { SignwellField } from './signwell';

export interface SignaturePlaceholder {
  type: 'signature' | 'initial' | 'date' | 'text';
  placeholder: string;
  label: string;
  description: string;
}

export const SIGNATURE_PLACEHOLDERS: SignaturePlaceholder[] = [
  {
    type: 'signature',
    placeholder: '[CLIENT_SIGNATURE]',
    label: 'Client Signature',
    description: 'Where the client will sign the document'
  },
  {
    type: 'initial',
    placeholder: '[CLIENT_INITIALS]',
    label: 'Client Initials',
    description: 'Where the client will initial the document'
  },
  {
    type: 'date',
    placeholder: '[SIGNATURE_DATE]',
    label: 'Signature Date',
    description: 'Date when the document is signed'
  },
  {
    type: 'text',
    placeholder: '[CLIENT_PRINTED_NAME]',
    label: 'Client Printed Name',
    description: 'Client name in printed form'
  }
];

/**
 * Parse signature placeholders from template content
 */
export function parseSignaturePlaceholders(content: string): { placeholder: string; type: SignaturePlaceholder['type'] }[] {
  const found: { placeholder: string; type: SignaturePlaceholder['type'] }[] = [];
  
  SIGNATURE_PLACEHOLDERS.forEach(({ placeholder, type }) => {
    const regex = new RegExp(`\\${placeholder}`, 'g');
    const matches = content.match(regex);
    if (matches) {
      matches.forEach(() => {
        found.push({ placeholder, type });
      });
    }
  });
  
  return found;
}

/**
 * Convert signature placeholders to Signwell fields with default positioning
 */
export function createSignwellFieldsFromPlaceholders(
  placeholders: { placeholder: string; type: SignaturePlaceholder['type'] }[]
): SignwellField[] {
  const fields: SignwellField[] = [];
  let signatureCount = 0;
  let initialCount = 0;
  let dateCount = 0;
  let textCount = 0;

  placeholders.forEach(({ type }) => {
    let field: SignwellField;

    switch (type) {
      case 'signature':
        field = {
          type: 'signature',
          x: 100 + (signatureCount * 250), // Offset multiple signatures horizontally
          y: 700 - (signatureCount * 100), // Offset vertically if needed
          width: 200,
          height: 50,
          page: 1,
          required: true,
          recipient: 'client'
        };
        signatureCount++;
        break;

      case 'initial':
        field = {
          type: 'initial',
          x: 100 + (initialCount * 150),
          y: 750 - (initialCount * 50),
          width: 50,
          height: 30,
          page: 1,
          required: true,
          recipient: 'client'
        };
        initialCount++;
        break;

      case 'date':
        field = {
          type: 'date',
          x: 350 + (dateCount * 150),
          y: 700 - (dateCount * 100),
          width: 100,
          height: 30,
          page: 1,
          required: true,
          recipient: 'client'
        };
        dateCount++;
        break;

      case 'text':
        field = {
          type: 'text',
          x: 100 + (textCount * 200),
          y: 650 - (textCount * 100),
          width: 180,
          height: 20,
          page: 1,
          required: true,
          recipient: 'client'
        };
        textCount++;
        break;

      default:
        return; // Skip unknown types
    }

    fields.push(field);
  });

  return fields;
}

/**
 * Replace text placeholders in content (for non-signature placeholders)
 */
export function replaceTextPlaceholders(
  content: string,
  replacements: Record<string, string>
): string {
  let processedContent = content;
  
  // Replace standard text placeholders
  Object.entries(replacements).forEach(([placeholder, value]) => {
    const regex = new RegExp(`\\[${placeholder}\\]`, 'g');
    processedContent = processedContent.replace(regex, value);
  });
  
  return processedContent;
}

/**
 * Remove signature placeholders from content since they'll be handled by Signwell
 */
export function removeSignaturePlaceholders(content: string): string {
  let processedContent = content;
  
  SIGNATURE_PLACEHOLDERS.forEach(({ placeholder }) => {
    const regex = new RegExp(`\\${placeholder}`, 'g');
    processedContent = processedContent.replace(regex, '');
  });
  
  // Clean up any double line breaks left by removed placeholders
  processedContent = processedContent.replace(/\n\n+/g, '\n\n');
  
  return processedContent;
}