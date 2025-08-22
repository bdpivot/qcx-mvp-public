import type { ManagedServiceItem } from '@/types/managedServices';

export interface DisplayableItem {
  id: string;
  name?: string;
  productName?: string;
  category: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

/**
 * Get display name based on detail level preference
 * @param item - The item to get display name for
 * @param showDetail - Whether to show detailed product names or category summary
 * @returns The appropriate display name
 */
export function getDisplayName(item: DisplayableItem, showDetail: boolean): string {
  if (showDetail) {
    return item.name || item.productName || 'Unknown Product';
  }
  return item.category;
}

/**
 * Group items by category for summary view
 * @param items - Array of items to group
 * @returns Object with category as key and grouped items as values
 */
export function groupItemsByCategory<T extends DisplayableItem>(items: T[]): Record<string, T[]> {
  return items.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

/**
 * Calculate category totals for summary view
 * @param items - Array of items in the category
 * @returns Object with quantity and total for the category
 */
export function getCategoryTotals<T extends DisplayableItem>(items: T[]): {
  totalQuantity: number;
  totalAmount: number;
  itemCount: number;
} {
  return {
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalAmount: items.reduce((sum, item) => sum + item.total, 0),
    itemCount: items.length
  };
}

/**
 * Load detail level preference from localStorage
 */
export function loadDetailLevelPreference(): boolean {
  const saved = localStorage.getItem('quoteDetailLevel');
  return saved ? JSON.parse(saved) : true; // Default to detailed view
}

/**
 * Save detail level preference to localStorage
 */
export function saveDetailLevelPreference(showDetail: boolean): void {
  localStorage.setItem('quoteDetailLevel', JSON.stringify(showDetail));
}