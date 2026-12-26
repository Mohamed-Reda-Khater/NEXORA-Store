export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderItem {
  product: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string;
}

export interface StatusEvent {
  status: OrderStatus;
  at: string;
  note?: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  user?: { _id: string; name: string; nameAr?: string; email: string; phone?: string } | string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  paymentMethod: 'cod' | 'card';
  paymentStatus: PaymentStatus;
  paymentSessionId?: string;
  paymentIntentId?: string;
  paidAt?: string | null;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  total: number;
  currency: string;
  customerNote?: string;
  statusHistory: StatusEvent[];
  placedAt: string;
  createdAt: string;
}

export interface CheckoutPayload {
  addressId?: string;
  shippingAddress?: ShippingAddress;
  paymentMethod: 'cod' | 'card';
  customerNote?: string;
  /** A newsletter or campaign code; the API checks it and burns it once used. */
  couponCode?: string;
}
