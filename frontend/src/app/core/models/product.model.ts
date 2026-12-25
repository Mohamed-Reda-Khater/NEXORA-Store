export interface CategoryRef {
  _id: string;
  name: string;
  nameAr?: string;
  slug: string;
}

export interface Category extends CategoryRef {
  description?: string;
  descriptionAr?: string;
  isActive?: boolean;
  productCount: number;
}

export interface ProductFacets {
  total: number;
  inStockCount: number;
  price: { min: number; max: number };
  categories: { _id: string; slug: string; name: string; nameAr?: string; count: number }[];
}

export interface Product {
  _id: string;
  name: string;
  nameAr?: string;
  slug: string;
  description: string;
  descriptionAr?: string;
  brand: string;
  category: CategoryRef;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  photoCredit?: string;
  photoSource?: string;
  stock: number;
  sku?: string;
  isActive: boolean;
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

export interface ProductPayload {
  name: string;
  nameAr?: string;
  description: string;
  descriptionAr?: string;
  brand?: string;
  category: string;
  price: number;
  compareAtPrice?: number | null;
  images: string[];
  photoCredit?: string;
  photoSource?: string;
  stock: number;
  sku?: string;
  isActive: boolean;
}
