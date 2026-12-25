import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** What the contact form sends. `company` is the hidden honeypot field. */
export interface ContactPayload {
  name: string;
  email: string;
  phone: string;
  subject?: string;
  message: string;
  company?: string;
  language?: 'ar' | 'en';
}

/**
 * What POST /contact answers. `delivered` says whether the shop's email went
 * out; the message itself is always saved first, so a false here means "we have
 * it, the notification failed", never "it was lost".
 */
export interface ContactResult {
  delivered: boolean;
  reference: string | null;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contact`;

  send(payload: ContactPayload): Observable<ContactResult> {
    return this.http.post<ContactResult>(this.url, payload);
  }
}
