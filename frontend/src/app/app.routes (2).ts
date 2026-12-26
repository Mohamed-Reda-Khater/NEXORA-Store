import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'NEXORA — tech and everyday essentials',
    loadComponent: () => import('./features/home/home').then((m) => m.HomePage),
  },
  {
    path: 'products',
    title: 'Shop · NEXORA',
    loadComponent: () => import('./features/shop/shop').then((m) => m.ShopPage),
  },
  {
    path: 'products/:slug',
    title: 'Product · NEXORA',
    loadComponent: () =>
      import('./features/product-detail/product-detail').then((m) => m.ProductDetailPage),
  },
  {
    path: 'cart',
    title: 'Your cart · NEXORA',
    loadComponent: () => import('./features/cart/cart').then((m) => m.CartPage),
  },
  {
    path: 'returns',
    title: 'My returns · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/orders/returns').then((m) => m.ReturnsPage),
  },
  {
    path: 'checkout',
    title: 'Checkout · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/checkout/checkout').then((m) => m.CheckoutPage),
  },
  {
    path: 'checkout/success',
    title: 'Payment received · NEXORA',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/checkout/payment-success').then((m) => m.PaymentSuccessPage),
  },
  {
    path: 'checkout/cancel',
    title: 'Payment cancelled · NEXORA',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/checkout/payment-cancel').then((m) => m.PaymentCancelPage),
  },
  {
    path: 'orders',
    title: 'Your orders · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/orders/order-list').then((m) => m.OrderListPage),
  },
  {
    path: 'orders/:id',
    title: 'Order · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/orders/order-detail').then((m) => m.OrderDetailPage),
  },
  {
    path: 'wishlist',
    title: 'Your wishlist · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/wishlist/wishlist').then((m) => m.WishlistPage),
  },
  {
    path: 'account',
    title: 'Your account · NEXORA',
    canActivate: [authGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.AccountPage),
  },
  {
    path: 'login',
    title: 'Sign in · NEXORA',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Create an account · NEXORA',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register').then((m) => m.RegisterPage),
  },
  {
    path: 'confirm-email',
    title: 'Confirm your email · NEXORA',
    loadComponent: () => import('./features/auth/confirm-email').then((m) => m.ConfirmEmailPage),
  },
  {
    path: 'forgot-password',
    title: 'Forgot password · NEXORA',
    loadComponent: () => import('./features/auth/forgot-password').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reset-password',
    title: 'New password · NEXORA',
    loadComponent: () => import('./features/auth/reset-password').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'auth/google/callback',
    title: 'Signing in · NEXORA',
    loadComponent: () => import('./features/auth/google-callback').then((m) => m.GoogleCallbackPage),
  },
  {
    path: 'contact',
    title: 'Contact · NEXORA',
    loadComponent: () => import('./features/contact/contact').then((m) => m.ContactPage),
  },
  {
    path: 'about',
    title: 'About · NEXORA',
    loadComponent: () => import('./features/about/about').then((m) => m.AboutPage),
  },
  {
    path: 'legal/:slug',
    title: 'Policies · NEXORA',
    loadComponent: () => import('./features/legal/legal').then((m) => m.LegalPage),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        title: 'Overview · NEXORA admin',
        loadComponent: () => import('./features/admin/overview').then((m) => m.AdminOverviewPage),
      },
      {
        path: 'products',
        title: 'Products · NEXORA admin',
        loadComponent: () => import('./features/admin/products').then((m) => m.AdminProductsPage),
      },
      {
        path: 'products/new',
        title: 'New product · NEXORA admin',
        loadComponent: () =>
          import('./features/admin/product-form').then((m) => m.AdminProductFormPage),
      },
      {
        path: 'products/:id/edit',
        title: 'Edit product · NEXORA admin',
        loadComponent: () =>
          import('./features/admin/product-form').then((m) => m.AdminProductFormPage),
      },
      {
        path: 'categories',
        title: 'Categories · NEXORA admin',
        loadComponent: () =>
          import('./features/admin/categories').then((m) => m.AdminCategoriesPage),
      },
      {
        path: 'orders',
        title: 'Orders · NEXORA admin',
        loadComponent: () => import('./features/admin/orders').then((m) => m.AdminOrdersPage),
      },
      {
        path: 'orders/:id',
        title: 'Order · NEXORA admin',
        loadComponent: () =>
          import('./features/admin/order-detail').then((m) => m.AdminOrderDetailPage),
      },
      {
        path: 'returns',
        title: 'Returns · NEXORA admin',
        loadComponent: () => import('./features/admin/returns').then((m) => m.AdminReturnsPage),
      },
      {
        path: 'customers',
        title: 'Customers · NEXORA admin',
        loadComponent: () =>
          import('./features/admin/customers').then((m) => m.AdminCustomersPage),
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found · NEXORA',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundPage),
  },
];
