export interface Review {
  _id: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  updatedAt?: string;
  user: { _id: string; name: string } | null;
}

export interface ReviewSummary {
  total: number;
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext?: boolean;
  hasPrev?: boolean;
}
