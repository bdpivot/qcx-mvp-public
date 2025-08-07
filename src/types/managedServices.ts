export interface CompanyInfo {
  name: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
}

export interface Requirements {
  users: number;
  servers: number;
  sites: number;
  currentSetup: string;
  painPoints: string;
}

export interface BundleSelection {
  selectedBundle: string;
  contractTerm: number;
}

export interface ManagedServiceItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  cost: number;
  total: number;
  setupFee?: number;
}

export interface ManagedQuote {
  items: ManagedServiceItem[];
  total: number;
  margin: number;
}

export interface DatabaseProduct {
  id: string;
  name: string;
  category_name: string;
  unit_price: number;
  unit_cost: number;
}

export type WizardAction = 
  | { type: 'UPDATE_QUANTITY'; itemId: string; quantity: number }
  | { type: 'ADD_ITEM'; item: ManagedServiceItem }
  | { type: 'REMOVE_ITEM'; itemId: string }
  | { type: 'SET_QUOTE'; quote: ManagedQuote };