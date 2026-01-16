import type { Timestamp } from 'firebase/firestore';

export interface CategoryType {
  id: string;
  name: string;
  order: number;
}

export interface MenuItemType {
  id:string;
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  createdAt?: Timestamp;
  isAvailable?: boolean;
}

export interface CartItemType extends MenuItemType {
  quantity: number;
}

export interface OrderItemType {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export type OrderStatus = 'PLACED' | 'CONFIRMED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';

export interface OrderType {
  id: string;
  numericId: number;
  createdAt: Timestamp;
  status: OrderStatus;
  items: OrderItemType[];
  customer: {
    name: string;
    phone: string;
    address: string;
    landmark?: string;
  };
  itemsTotalPrice: number;
  parcelCharge: number;
  deliveryCharge: number;
  offer: {
    name: string;
    discount: number;
  } | null;
  totalAmount: number;
  isSeen?: boolean;
}

export interface ChargesType {
    parcelCharge: number;
    isParcelChargePerItem?: boolean;
    deliveryCharge: number;
    latitude?: number;
    longitude?: number;
    serviceRadius?: number;
    startTime?: string;
    closeTime?: string;
    minimumOrderValue?: number;
    extraParcelCharge?: number;
    extraParcelChargeItemIds?: string[];
}

export interface OfferType {
    name: string;
    description: string;
    type: 'percentage' | 'fixed';
    value: number;
    isActive: boolean;
}
