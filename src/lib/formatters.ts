/**
 * Format a number with commas as thousands separators
 */
export function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

/**
 * Format a currency value with commas and dollar sign
 */
export function formatCurrency(value: number): string {
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format a percentage value
 */
export function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`;
}

/**
 * Calculate tax amount based on subtotal, tax rate, and non-taxable categories
 */
export function calculateTax(
  items: Array<{ total: number; category: string }>,
  taxRate: number,
  nonTaxableCategories: string[]
): number {
  const taxableTotal = items.reduce((sum, item) => {
    if (nonTaxableCategories.includes(item.category)) {
      return sum;
    }
    return sum + item.total;
  }, 0);

  return taxableTotal * (taxRate / 100);
}

/**
 * Separate Microsoft products from other items - for PricingCalculator
 */
export function separateMicrosoftProducts<T extends { 
  product: { category: string; primaryVendor?: string; }; 
  total: number; 
  quantity: number; 
  productId: string; 
}>(
  items: T[]
): { mspItems: T[]; microsoftItems: T[] };

/**
 * Separate Microsoft products from other items - for QuoteCalculator  
 */
export function separateMicrosoftProducts<T extends { 
  category: string; 
  primaryVendor?: string; 
  total: number;
}>(
  items: T[]
): { mspItems: T[]; microsoftItems: T[] };

export function separateMicrosoftProducts(items: any[]): { mspItems: any[]; microsoftItems: any[] } {
  const mspItems: any[] = [];
  const microsoftItems: any[] = [];

  items.forEach(item => {
    // Handle PricingCalculator structure
    if (item.product) {
      if (item.product.primaryVendor === 'Office 365' || item.product.category.toLowerCase().includes('microsoft')) {
        microsoftItems.push(item);
      } else {
        mspItems.push(item);
      }
    } 
    // Handle QuoteCalculator structure
    else if (item.category) {
      if (item.primaryVendor === 'Office 365' || item.category.toLowerCase().includes('microsoft')) {
        microsoftItems.push(item);
      } else {
        mspItems.push(item);
      }
    }
  });

  return { mspItems, microsoftItems };
}