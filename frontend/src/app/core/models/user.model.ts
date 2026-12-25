export type UserRole = 'customer' | 'admin';

export interface Address {
  _id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string;
  isDefault: boolean;
}

export interface User {
  _id: string;
  name: string;
  /** Optional Arabic display name, shown while the shop is in Arabic. */
  nameAr?: string;
  email: string;
  phone?: string;
  role: UserRole;
  addresses: Address[];
  wishlist: string[];
  /** Path of the uploaded profile picture, empty when the default avatar is used. */
  avatarUrl?: string;
  /** False until the emailed code is confirmed; such an account cannot sign in. */
  emailVerified: boolean;
  /** False on an account created through Google that has not set a password yet. */
  passwordSet: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

/** What POST /auth/register answers: no session yet, just the code on its way. */
export interface RegisterResponse {
  requiresVerification: boolean;
  email: string;
  expiresInMinutes: number;
  resendAfterSeconds: number;
  message: string;
}

export interface MessageResponse {
  message: string;
  resendAfterSeconds: number;
}

export interface AddressPayload {
  label?: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
}
