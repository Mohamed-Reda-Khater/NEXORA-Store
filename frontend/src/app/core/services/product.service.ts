import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../models/api.model';
import { Product, ProductFacets } from '../models/product.model';
import { Pagination, Review, ReviewSummary } from '../models/review.model';

export interface ProductQuery {
  q?: string;
  category?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: string;
  page?: number;
  limit?: number;
  inStock?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/products`;

  list(query: ProductQuery = {}): Observable<Paginated<Product>> {
    let params = new HttpParams();
    if (query.q) params = params.set('q', query.q);
    if (query.category) params = params.set('category', query.category);
    if (query.minPrice !== null && query.minPrice !== undefined) {
      params = params.set('minPrice', String(query.minPrice));
    }
    if (query.maxPrice !== null && query.maxPrice !== undefined) {
      params = params.set('maxPrice', String(query.maxPrice));
    }
    if (query.sort) params = params.set('sort', query.sort);
    if (query.inStock) params = params.set('inStock', 'true');
    params = params.set('page', String(query.page ?? 1));
    params = params.set('limit', String(query.limit ?? 12));

    return this.http.get<Paginated<Product>>(this.url, { params });
  }

  /** Counts for the filter panel: totals per category, in stock, and the price span. */
  facets(query: ProductQuery = {}): Observable<ProductFacets> {
    let params = new HttpParams();
    if (query.q) params = params.set('q', query.q);
    if (query.category) params = params.set('category', query.category);
    if (query.minPrice !== null && query.minPrice !== undefined) {
      params = params.set('minPrice', String(query.minPrice));
    }
    if (query.maxPrice !== null && query.maxPrice !== undefined) {
      params = params.set('maxPrice', String(query.maxPrice));
    }
    if (query.inStock) params = params.set('inStock', 'true');
    return this.http.get<ProductFacets>(`${this.url}/facets`, { params });
  }

  getBySlug(slug: string): Observable<{ product: Product }> {
    return this.http.get<{ product: Product }>(`${this.url}/${slug}`);
  }

  related(slug: string): Observable<{ items: Product[] }> {
    return this.http.get<{ items: Product[] }>(`${this.url}/${slug}/related`);
  }

  reviews(slug: string, page = 1, limit = 6): Observable<{
    items: Review[];
    pagination: Pagination;
    summary: ReviewSummary;
  }> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<{ items: Review[]; pagination: Pagination; summary: ReviewSummary }>(
      `${this.url}/${slug}/reviews`,
      { params }
    );
  }

  submitReview(
    productId: string,
    payload: { rating: number; title?: string; comment?: string }
  ): Observable<{ review: Review }> {
    return this.http.post<{ review: Review }>(`${this.url}/${productId}/reviews`, payload);
  }

  myReviews(): Observable<{ items: unknown[] }> {
    return this.http.get<{ items: unknown[] }>(`${environment.apiUrl}/reviews/mine`);
  }
}
