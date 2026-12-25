import { environment } from '../../environments/environment';

/** Turns a stored path such as /uploads/x.svg into a full URL. */
export function fileUrl(path: string | null | undefined): string {
  if (!path) return 'assets/placeholder.svg';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${environment.fileBaseUrl}${path}`;
}

export function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    processing: 'Processing',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return labels[status] ?? status;
}

export function orderStatusClasses(status: string): string {
  const classes: Record<string, string> = {
    pending: 'bg-saffron/15 text-[#8a5a00] ring-saffron/35',
    confirmed: 'bg-ink/5 text-ink ring-ink/15',
    processing: 'bg-cream text-ink/70 ring-line',
    shipped: 'bg-ink text-white ring-ink',
    delivered: 'bg-stock/10 text-stock ring-stock/25',
    cancelled: 'bg-tangerine/10 text-tangerine ring-tangerine/25',
  };
  return classes[status] ?? 'bg-cream text-ink/60 ring-line';
}
