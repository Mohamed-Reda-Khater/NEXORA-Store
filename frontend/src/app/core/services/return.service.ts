import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReturnItem {
  product: string;
  name: string;
  quantity: number;
  lineTotal: number;
}

export interface ReturnRequest {
  id: string;
  orderNumber: string;
  items: ReturnItem[];
  reason: string;
  note?: string;
  status: 'requested' | 'approved' | 'rejected' | 'received' | 'refunded';
  adminNote?: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ReturnService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  /** What the order page needs: the requests for this order and whether one can be made. */
  forOrder(orderId: string): Observable<{ items: ReturnRequest[]; canRequest: boolean; windowDays: number; windowEndsAt: string }> {
    return this.http.get<{ items: ReturnRequest[]; canRequest: boolean; windowDays: number; windowEndsAt: string }>(
      `${this.base}/orders/${orderId}/returns`
    );
  }

  request(orderId: string, reason: string): Observable<{ return: ReturnRequest }> {
    return this.http.post<{ return: ReturnRequest }>(`${this.base}/orders/${orderId}/returns`, { reason });
  }

  mine(): Observable<{ items: ReturnRequest[] }> {
    return this.http.get<{ items: ReturnRequest[] }>(`${this.base}/returns`);
  }
}
