import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Address, AddressPayload } from '../models/user.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class AddressService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/users/me/addresses`;

  list(): Observable<{ addresses: Address[] }> {
    return this.http
      .get<{ addresses: Address[] }>(this.url)
      .pipe(tap((response) => this.syncUser(response.addresses)));
  }

  create(payload: AddressPayload): Observable<{ addresses: Address[] }> {
    return this.http
      .post<{ addresses: Address[] }>(this.url, payload)
      .pipe(tap((response) => this.syncUser(response.addresses)));
  }

  update(id: string, payload: AddressPayload): Observable<{ addresses: Address[] }> {
    return this.http
      .patch<{ addresses: Address[] }>(`${this.url}/${id}`, payload)
      .pipe(tap((response) => this.syncUser(response.addresses)));
  }

  remove(id: string): Observable<{ addresses: Address[] }> {
    return this.http
      .delete<{ addresses: Address[] }>(`${this.url}/${id}`)
      .pipe(tap((response) => this.syncUser(response.addresses)));
  }

  setDefault(id: string): Observable<{ addresses: Address[] }> {
    return this.http
      .patch<{ addresses: Address[] }>(`${this.url}/${id}/default`, {})
      .pipe(tap((response) => this.syncUser(response.addresses)));
  }

  private syncUser(addresses: Address[]): void {
    const user = this.auth.user();
    // A reply without an address list must never blank the saved list.
    if (user && Array.isArray(addresses)) this.auth.setUser({ ...user, addresses });
  }
}
