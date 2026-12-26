import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../models/api.model';
import { Category, Product, ProductPayload } from '../models/product.model';
import { Order, OrderStatus } from '../models/order.model';

export interface AdminStats {
  products: number;
  orders: number;
  customers: number;
  openOrders: number;
  revenue: number;
  averageOrderValue: number;
  revenueThisMonth: number;
  revenueChange: number | null;
  ordersThisMonth: number;
  ordersChange: number | null;
  newCustomers: number;
  customersChange: number | null;
}

export interface RevenuePoint {
  date: string;
  total: number;
  orders: number;
}

export interface TopProduct {
  _id: string;
  name: string;
  image: string;
  units: number;
  revenue: number;
}

export interface LowStockItem {
  _id: string;
  name: string;
  stock: number;
  price: number;
  images: string[];
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface StatsResponse {
  stats: AdminStats;
  revenueSeries: RevenuePoint[];
  statusBreakdown: StatusCount[];
  topProducts: TopProduct[];
  lowStock: LowStockItem[];
  recentOrders: Order[];
}

export interface CustomerRow {
  _id: string;
  name: string;
  /** Optional Arabic display name, shown while the shop is in Arabic. */
  nameAr?: string;
  email: string;
  phone?: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  /** How many reviews the account wrote: the delete dialog states it. */
  reviewCount?: number;
  wishlistCount?: number;
  cartItems?: number;
}

/** What DELETE /admin/customers/:id reports it removed. */
export interface RemovedCustomerData {
  orders: number;
  orderItems: number;
  reviews: number;
  cartItems: number;
  wishlistItems: number;
  addresses: number;
  tokens: number;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/admin`;

  stats(): Observable<StatsResponse> {
    return this.http.get<StatsResponse>(`${this.url}/stats`);
  }

  /** Removes the customer and everything that belongs to them. */
  deleteCustomer(id: string): Observable<{ message: string; removed: RemovedCustomerData }> {
    return this.http.delete<{ message: string; removed: RemovedCustomerData }>(`${this.url}/customers/${id}`);
  }

  products(query: { q?: string; page?: number; limit?: number } = {}): Observable<Paginated<Product>> {
    let params = new HttpParams();
    if (query.q) params = params.set('q', query.q);
    params = params.set('page', String(query.page ?? 1));
    params = params.set('limit', String(query.limit ?? 10));
    return this.http.get<Paginated<Product>>(`${this.url}/products`, { params });
  }

  product(id: string): Observable<{ product: Product }> {
    return this.http.get<{ product: Product }>(`${this.url}/products/${id}`);
  }

  createProduct(payload: ProductPayload): Observable<{ product: Product }> {
    return this.http.post<{ product: Product }>(`${this.url}/products`, payload);
  }

  updateProduct(id: string, payload: Partial<ProductPayload>): Observable<{ product: Product }> {
    return this.http.patch<{ product: Product }>(`${this.url}/products/${id}`, payload);
  }

  deleteProduct(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.url}/products/${id}`);
  }

  categories(): Observable<{ items: Category[] }> {
    return this.http.get<{ items: Category[] }>(`${this.url}/categories`);
  }

  createCategory(payload: { name: string; description?: string }): Observable<{ category: Category }> {
    return this.http.post<{ category: Category }>(`${this.url}/categories`, payload);
  }

  updateCategory(
    id: string,
    payload: { name?: string; description?: string; isActive?: boolean }
  ): Observable<{ category: Category }> {
    return this.http.patch<{ category: Category }>(`${this.url}/categories/${id}`, payload);
  }

  deleteCategory(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.url}/categories/${id}`);
  }

  orders(query: { status?: string; q?: string; page?: number; limit?: number } = {}): Observable<
    Paginated<Order>
  > {
    let params = new HttpParams();
    if (query.status) params = params.set('status', query.status);
    if (query.q) params = params.set('q', query.q);
    params = params.set('page', String(query.page ?? 1));
    params = params.set('limit', String(query.limit ?? 10));
    return this.http.get<Paginated<Order>>(`${this.url}/orders`, { params });
  }

  order(id: string): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(`${this.url}/orders/${id}`);
  }

  updateOrderStatus(id: string, status: OrderStatus, note = ''): Observable<{ order: Order }> {
    return this.http.patch<{ order: Order }>(`${this.url}/orders/${id}/status`, { status, note });
  }

  customers(query: { q?: string; page?: number; limit?: number } = {}): Observable<
    Paginated<CustomerRow>
  > {
    let params = new HttpParams();
    if (query.q) params = params.set('q', query.q);
    params = params.set('page', String(query.page ?? 1));
    params = params.set('limit', String(query.limit ?? 10));
    return this.http.get<Paginated<CustomerRow>>(`${this.url}/customers`, { params });
  }

  uploadImage(file: File): Observable<{ url: string; filename: string; size: number }> {
    const form = new FormData();
    form.append('image', file);
    return this.http.post<{ url: string; filename: string; size: number }>(
      `${this.url}/uploads`,
      form
    );
  }
}
