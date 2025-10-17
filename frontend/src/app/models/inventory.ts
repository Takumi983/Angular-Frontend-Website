export interface Inventory {
  inventoryId: string;      // e.g. "I-00001"
  userId: string;
  ingredientName: string;
  category: string;
  location: string;
  unit: string;
  quantity: number;
  cost?: number;
  lowStockThreshold?: number;
  purchaseDate?: string;
  expirationDate?: string;
  createdDate?: string;
  createdAt?: string;
  updatedAt?: string;
}