import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WishlistProvider } from './context/WishlistContext';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import AdminGuard from './components/AdminGuard';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CustomProductDetailPage from './pages/CustomProductDetailPage';

// Lazy-load secondary & admin routes to shrink initial storefront JS bundle & boost Core Web Vitals
const CartPage = lazy(() => import('./pages/CartPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const B2BPortalPage = lazy(() => import('./pages/B2BPortalPage'));
const B2BProductDetailPage = lazy(() => import('./pages/B2BProductDetailPage'));
const AdminAddProductPage = lazy(() => import('./pages/AdminAddProductPage'));
const AdminB2BPage = lazy(() => import('./pages/AdminB2BPage'));
const AdminReelsPage = lazy(() => import('./pages/AdminReelsPage'));

import './App.css';

function PageLoadingFallback() {
  return (
    <div
      style={{
        minHeight: '55vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary, #FFFCF5)',
        color: 'var(--espresso, #39332E)',
        fontFamily: 'Cormorant, serif',
        fontSize: '24px',
        fontStyle: 'italic',
      }}
    >
      Loading…
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WishlistProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route path="/" element={<Layout />}>
                {/* Storefront Home */}
                <Route index element={<HomePage />} />

                {/* Catalog / Shop */}
                <Route path="shop" element={<ShopPage />} />

                {/* Product Detail Views */}
                <Route path="product/:slug" element={<ProductDetailPage />} />
                <Route path="custom/:slug" element={<CustomProductDetailPage />} />

                {/* Commerce Flow */}
                <Route path="cart" element={<CartPage />} />
                <Route path="wishlist" element={<WishlistPage />} />
                <Route path="checkout" element={<CheckoutPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="my-orders" element={<OrdersPage />} />

                {/* Wholesale / B2B */}
                <Route path="b2b" element={<B2BPortalPage />} />
                <Route path="b2b/:slug" element={<B2BProductDetailPage />} />

                {/* Administrator Studio Views */}
                <Route
                  path="admin/add-product"
                  element={
                    <AdminGuard>
                      <AdminAddProductPage />
                    </AdminGuard>
                  }
                />
                <Route
                  path="admin/b2b"
                  element={
                    <AdminGuard>
                      <AdminB2BPage />
                    </AdminGuard>
                  }
                />
                <Route
                  path="admin/reels"
                  element={
                    <AdminGuard>
                      <AdminReelsPage />
                    </AdminGuard>
                  }
                />

                {/* Fallback & Catch-all route */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </WishlistProvider>
    </AuthProvider>
  );
}
