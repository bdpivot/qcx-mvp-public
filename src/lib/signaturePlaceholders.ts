import { SignwellField } from './signwell';
import { formatCurrency } from './formatters';
import { groupItemsByCategory, getCategoryTotals } from './quoteDisplayUtils';

export interface SignaturePlaceholder {
  type: 'signature' | 'initial' | 'date' | 'text';
  placeholder: string;
  label: string;
  description: string;
}

export interface QuotePlaceholder {
  placeholder: string;
  label: string;
  description: string;
  requiresQuoteData: boolean;
}

export interface QuoteData {
  id: string;
  quote_number: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  total_amount: number;
  quote_data: {
    items?: Array<{
      id: string;
      category: string;
      productName: string;
      microsoftName?: string;
      quantity: number;
      unitPrice: number;
      total: number;
      description?: string;
    }>;
    subtotal?: number;
    tax?: number;
    notes?: string;
    contractTerm?: number;
    trialMonthlyAmount?: number;
    bottomLineDiscount?: number;
  };
}

export const QUOTE_PLACEHOLDERS: QuotePlaceholder[] = [
  // Basic quote information
  {
    placeholder: '{{QUOTE_NUMBER}}',
    label: 'Quote Number',
    description: 'The unique quote identifier',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_TOTAL}}',
    label: 'Quote Total',
    description: 'Total amount of the quote',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_SUBTOTAL}}',
    label: 'Quote Subtotal',
    description: 'Subtotal before tax',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_TAX}}',
    label: 'Quote Tax',
    description: 'Tax amount',
    requiresQuoteData: true
  },
  {
    placeholder: '{{CUSTOMER_NAME}}',
    label: 'Customer Company Name',
    description: 'Customer company name from quote',
    requiresQuoteData: true
  },
  {
    placeholder: '{{CUSTOMER_CONTACT}}',
    label: 'Customer Contact Name',
    description: 'Customer contact person name',
    requiresQuoteData: true
  },
  {
    placeholder: '{{CUSTOMER_EMAIL}}',
    label: 'Customer Email',
    description: 'Customer email address',
    requiresQuoteData: true
  },
  
  // Quote items tables
  {
    placeholder: '{{QUOTE_ITEMS_TABLE}}',
    label: 'All Quote Items Table',
    description: 'Complete formatted table of all quote items',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_ITEMS_TABLE|detailed}}',
    label: 'Detailed Quote Items Table',
    description: 'Detailed table showing individual products',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_ITEMS_TABLE|summary}}',
    label: 'Summary Quote Items Table',
    description: 'Summary table grouped by category',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_ITEMS_MSP}}',
    label: 'MSP Services Table',
    description: 'Table of managed services and products only',
    requiresQuoteData: true
  },
  {
    placeholder: '{{QUOTE_ITEMS_MICROSOFT}}',
    label: 'Microsoft Products Table',
    description: 'Table of Microsoft products and licensing only',
    requiresQuoteData: true
  },
  
  // Contract information
  {
    placeholder: '{{CONTRACT_TERM}}',
    label: 'Contract Term',
    description: 'Contract duration in months',
    requiresQuoteData: true
  },
  {
    placeholder: '{{TRIAL_AMOUNT}}',
    label: 'Trial Period Amount',
    description: 'Monthly amount during trial period',
    requiresQuoteData: true
  },
  
  // Additional info
  {
    placeholder: '{{QUOTE_NOTES}}',
    label: 'Quote Notes',
    description: 'Additional notes from the quote',
    requiresQuoteData: true
  }
];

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
 * Generate HTML table for quote items
 */
function generateQuoteItemsTable(items: QuoteData['quote_data']['items'], detailed: boolean = true): string {
  if (!items || items.length === 0) {
    return '<p>No items in quote</p>';
  }

  const tableHeader = `
    <table border="1" cellpadding="8" cellspacing="0" style="width: 100%; border-collapse: collapse; margin: 20px 0;">
      <thead style="background-color: #f5f5f5;">
        <tr>
          <th style="text-align: left; padding: 12px; border: 1px solid #ddd;">Product/Service</th>
          <th style="text-align: center; padding: 12px; border: 1px solid #ddd;">Qty</th>
          <th style="text-align: right; padding: 12px; border: 1px solid #ddd;">Unit Price</th>
          <th style="text-align: right; padding: 12px; border: 1px solid #ddd;">Total</th>
        </tr>
      </thead>
      <tbody>`;

  let tableRows = '';
  
  if (detailed) {
    items.forEach((item, index) => {
      const bgColor = index % 2 === 0 ? '#ffffff' : '#f9f9f9';
      tableRows += `
        <tr style="background-color: ${bgColor};">
          <td style="padding: 12px; border: 1px solid #ddd;">
            <strong>${item.productName}</strong><br>
            <small style="color: #666;">${item.category}</small>
            ${item.microsoftName ? `<br><small style="color: #666;">MS: ${item.microsoftName}</small>` : ''}
            ${item.description ? `<br><small style="color: #666;">${item.description}</small>` : ''}
          </td>
          <td style="text-align: center; padding: 12px; border: 1px solid #ddd;">${item.quantity}</td>
          <td style="text-align: right; padding: 12px; border: 1px solid #ddd;">${formatCurrency(item.unitPrice)}</td>
          <td style="text-align: right; padding: 12px; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(item.total)}</td>
        </tr>`;
    });
  } else {
    // Summary view - group by category
    const grouped = groupItemsByCategory(items.map(item => ({
      id: item.id,
      name: item.productName,
      productName: item.productName,
      category: item.category,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.total
    })));

    Object.entries(grouped).forEach(([category, categoryItems], index) => {
      const totals = getCategoryTotals(categoryItems);
      const bgColor = index % 2 === 0 ? '#ffffff' : '#f9f9f9';
      
      tableRows += `
        <tr style="background-color: ${bgColor};">
          <td style="padding: 12px; border: 1px solid #ddd;">
            <strong>${category}</strong><br>
            <small style="color: #666;">${totals.itemCount} products</small>
          </td>
          <td style="text-align: center; padding: 12px; border: 1px solid #ddd;">${totals.totalQuantity}</td>
          <td style="text-align: right; padding: 12px; border: 1px solid #ddd;">-</td>
          <td style="text-align: right; padding: 12px; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(totals.totalAmount)}</td>
        </tr>`;
    });
  }

  return tableHeader + tableRows + '</tbody></table>';
}

/**
 * Generate HTML table for specific item types (MSP or Microsoft)
 */
function generateFilteredItemsTable(items: QuoteData['quote_data']['items'], type: 'msp' | 'microsoft'): string {
  if (!items || items.length === 0) {
    return '<p>No items in quote</p>';
  }

  const filteredItems = items.filter(item => {
    if (type === 'microsoft') {
      return item.category.toLowerCase().includes('microsoft') || 
             item.category.toLowerCase().includes('licensing') ||
             item.microsoftName;
    } else {
      return !(item.category.toLowerCase().includes('microsoft') || 
               item.category.toLowerCase().includes('licensing') ||
               item.microsoftName);
    }
  });

  if (filteredItems.length === 0) {
    return `<p>No ${type === 'microsoft' ? 'Microsoft' : 'MSP'} items in quote</p>`;
  }

  const title = type === 'microsoft' ? 'Microsoft Products & Licensing' : 'Managed Services & Products';
  
  return `<h3 style="margin: 20px 0 10px 0; color: #333;">${title}</h3>` + 
         generateQuoteItemsTable(filteredItems, true);
}

/**
 * Replace quote placeholders in content
 */
export function replaceQuotePlaceholders(
  content: string,
  quoteData?: QuoteData
): string {
  if (!quoteData) {
    // If no quote data, just remove the placeholders
    let processedContent = content;
    QUOTE_PLACEHOLDERS.forEach(({ placeholder }) => {
      const regex = new RegExp(placeholder.replace(/[{}|]/g, '\\$&'), 'g');
      processedContent = processedContent.replace(regex, '[Quote data not available]');
    });
    return processedContent;
  }

  let processedContent = content;
  const { quote_data } = quoteData;

  // Basic replacements
  const replacements: Record<string, string> = {
    '{{QUOTE_NUMBER}}': quoteData.quote_number || '',
    '{{QUOTE_TOTAL}}': formatCurrency(quoteData.total_amount || 0),
    '{{QUOTE_SUBTOTAL}}': formatCurrency(quote_data.subtotal || 0),
    '{{QUOTE_TAX}}': formatCurrency(quote_data.tax || 0),
    '{{CUSTOMER_NAME}}': quoteData.company_name || '',
    '{{CUSTOMER_CONTACT}}': quoteData.contact_name || '',
    '{{CUSTOMER_EMAIL}}': quoteData.contact_email || '',
    '{{CONTRACT_TERM}}': quote_data.contractTerm ? `${quote_data.contractTerm} months` : '',
    '{{TRIAL_AMOUNT}}': quote_data.trialMonthlyAmount ? formatCurrency(quote_data.trialMonthlyAmount) : '',
    '{{QUOTE_NOTES}}': quote_data.notes || ''
  };

  // Handle table placeholders
  if (quote_data.items) {
    replacements['{{QUOTE_ITEMS_TABLE}}'] = generateQuoteItemsTable(quote_data.items, true);
    replacements['{{QUOTE_ITEMS_TABLE|detailed}}'] = generateQuoteItemsTable(quote_data.items, true);
    replacements['{{QUOTE_ITEMS_TABLE|summary}}'] = generateQuoteItemsTable(quote_data.items, false);
    replacements['{{QUOTE_ITEMS_MSP}}'] = generateFilteredItemsTable(quote_data.items, 'msp');
    replacements['{{QUOTE_ITEMS_MICROSOFT}}'] = generateFilteredItemsTable(quote_data.items, 'microsoft');
  }

  // Apply all replacements
  Object.entries(replacements).forEach(([placeholder, value]) => {
    const regex = new RegExp(placeholder.replace(/[{}|]/g, '\\$&'), 'g');
    processedContent = processedContent.replace(regex, value);
  });

  return processedContent;
}

/**
 * Process all placeholders in template content
 */
export function processAllPlaceholders(
  content: string,
  textReplacements: Record<string, string> = {},
  quoteData?: QuoteData
): string {
  // First replace quote placeholders if quote data is available
  let processedContent = replaceQuotePlaceholders(content, quoteData);
  
  // Then replace standard text placeholders
  processedContent = replaceTextPlaceholders(processedContent, textReplacements);
  
  // Finally remove signature placeholders
  processedContent = removeSignaturePlaceholders(processedContent);
  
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