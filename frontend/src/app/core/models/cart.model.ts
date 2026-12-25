export interface CartItem {
  product: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    images: string[];
    stock: number;
    isActive: boolean;
    brand?: string;
  };
  quantity: number;
  lineTotal: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  itemCount: number;
  freeShippingThreshold: number;
  currency: string;
}
