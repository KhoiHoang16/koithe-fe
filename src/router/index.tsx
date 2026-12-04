import { Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, Outlet } from 'react-router-dom';
import { LoadingScreen } from '@/shared/components/feedback/loading-spinner';
import { ScrollToTop } from '@/components/common/scroll-to-top';
import { SmoothScroll } from '@/components/common/smooth-scroll';
import { ProtectedRoute, GuestRoute } from './route-helpers';
import * as LazyPages from './lazy-pages';

// =====================================================================
// LAYOUTS
// =====================================================================
import { CustomerLayout } from '@/components/layout/customer-layout';
import { AdminLayout } from '@/components/layout/admin-layout';
import { AuthLayout } from '@/components/layout/auth-layout';

const withSuspense = (element: React.ReactNode) => (
  <Suspense fallback={<LoadingScreen />}>{element}</Suspense>
);

function RootLayout() {
  return (
    <>
      <ScrollToTop />
      <SmoothScroll />
      <Outlet />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
  // ===================================================================
  // AUTH ROUTES (chỉ cho khách chưa đăng nhập)
  // ===================================================================
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/login',
        element: (
          <GuestRoute>
            {withSuspense(<LazyPages.LoginPage />)}
          </GuestRoute>
        ),
      },
      {
        path: '/register',
        element: (
          <GuestRoute>
            {withSuspense(<LazyPages.RegisterPage />)}
          </GuestRoute>
        ),
      },
      {
        path: '/forgot-password',
        element: (
          <GuestRoute>
            {withSuspense(<LazyPages.ForgotPasswordPage />)}
          </GuestRoute>
        ),
      },
    ],
  },

  // ===================================================================
  // CUSTOMER / PUBLIC ROUTES
  // ===================================================================
  {
    element: <CustomerLayout />,
    children: [
      { path: '/', element: withSuspense(<LazyPages.HomePage />) },
      { path: '/about', element: withSuspense(<LazyPages.AboutPage />) },
      { path: '/menu', element: withSuspense(<LazyPages.MenuPage />) },
      { path: '/menu/:productId', element: withSuspense(<LazyPages.ProductDetailPage />) },
      { path: '/cart', element: withSuspense(<LazyPages.CartPage />) },
      { path: '/checkout', element: withSuspense(<LazyPages.CheckoutPage />) },
      { path: '/checkout/payment', element: withSuspense(<LazyPages.PaymentPage />) },
      {
        path: '/checkout/payment/callback',
        element: withSuspense(<LazyPages.PaymentCallbackPage />),
      },
      { path: '/order-success/:orderId', element: withSuspense(<LazyPages.OrderSuccessPage />) },
      { path: '/track-order', element: withSuspense(<LazyPages.TrackOrderPage />) },
      { path: '/qr/:tableToken', element: withSuspense(<LazyPages.QrOrderPage />) },

      // Customer routes (yêu cầu đăng nhập)
      {
        path: '/profile',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN', 'MANAGER', 'CASHIER', 'BARISTA']}>
            {withSuspense(<LazyPages.ProfilePage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: '/orders',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER']}>
            {withSuspense(<LazyPages.OrderHistoryPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: '/orders/:orderId',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER']}>
            {withSuspense(<LazyPages.OrderTrackingPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: '/loyalty',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER']}>
            {withSuspense(<LazyPages.LoyaltyPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: '/addresses',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER']}>
            {withSuspense(<LazyPages.AddressBookPage />)}
          </ProtectedRoute>
        ),
      },
      {
        path: '/favorites',
        element: (
          <ProtectedRoute allowedRoles={['CUSTOMER']}>
            {withSuspense(<LazyPages.FavoritesPage />)}
          </ProtectedRoute>
        ),
      },
    ],
  },

  // ===================================================================
  // ADMIN / MANAGER ROUTES
  // ===================================================================
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: withSuspense(<LazyPages.AdminDashboardPage />) },
      { path: 'products', element: withSuspense(<LazyPages.AdminProductsPage />) },
      { path: 'products/new', element: withSuspense(<LazyPages.AdminProductFormPage />) },
      { path: 'products/:id/edit', element: withSuspense(<LazyPages.AdminProductFormPage />) },
      { path: 'categories', element: withSuspense(<LazyPages.AdminCategoriesPage />) },
      { path: 'toppings', element: withSuspense(<LazyPages.AdminToppingsPage />) },
      { path: 'orders', element: withSuspense(<LazyPages.AdminOrdersPage />) },
      { path: 'orders/:id', element: withSuspense(<LazyPages.AdminOrderDetailPage />) },
      { path: 'promotions', element: withSuspense(<LazyPages.AdminPromotionsPage />) },
      { path: 'vouchers', element: <Navigate to="/admin/promotions?tab=vouchers" replace /> },
      {
        path: 'employees',
        element: (
          <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
            {withSuspense(<LazyPages.AdminEmployeesPage />)}
          </ProtectedRoute>
        ),
      },

      { path: 'tables', element: withSuspense(<LazyPages.AdminTablesPage />) },
      { path: 'inventory', element: withSuspense(<LazyPages.AdminInventoryPage />) },
      { path: 'suppliers', element: withSuspense(<LazyPages.AdminSuppliersPage />) },
      { path: 'reports', element: withSuspense(<LazyPages.AdminReportsPage />) },
      { path: 'settings', element: withSuspense(<LazyPages.AdminSettingsPage />) },
    ],
  },

  // ===================================================================
  // Customer management and shifts are available to cashiers.
  // Other admin routes retain their existing ADMIN/MANAGER guard.
  {
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'CASHIER']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: '/admin/shifts', element: withSuspense(<LazyPages.AdminShiftsPage />) },
      { path: '/admin/customers', element: withSuspense(<LazyPages.AdminCustomersPage />) },
      { path: '/admin/customers/:id', element: withSuspense(<LazyPages.AdminCustomerDetailPage />) },
    ],
  },
  // ERROR ROUTES
  // ===================================================================
      { path: '/forbidden', element: withSuspense(<LazyPages.ForbiddenPage />) },
      { path: '*', element: withSuspense(<LazyPages.NotFoundPage />) },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

