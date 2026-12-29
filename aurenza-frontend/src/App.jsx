import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion, MotionConfig } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AtelierAgentDrawer from './components/AtelierAgentDrawer';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';

import Home from './pages/Home';

const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Collections = lazy(() => import('./pages/Collections'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

const BuildYourBundle = lazy(() => import('./pages/BuildYourBundle'));
const Combos = lazy(() => import('./pages/Combos'));
const VirtualTryOn = lazy(() => import('./pages/VirtualTryOn'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const OrderHistory = lazy(() => import('./pages/OrderHistory'));
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const LookbookHero = lazy(() => import('./components/lookbook/LookbookHero'));

const AdminProducts = lazy(() => import('./components/admin/products/AdminProducts'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'));
const AdminInventory = lazy(() => import('./pages/admin/AdminInventory'));
const AdminOperations = lazy(() => import('./pages/admin/AdminOperations'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminHero = lazy(() => import('./pages/admin/AdminHero'));
const AdminDesign = lazy(() => import('./pages/admin/AdminDesign'));

const RouteLoader = () => (
  <div className="route-loader">
    Loading AURENZA Atelier...
  </div>
);

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const showFloatingConcierge = !isAdminRoute && location.pathname !== '/try-on';
  const hideFloatingConcierge = location.pathname.startsWith('/checkout');
  const mobileFloatClass = location.pathname.startsWith('/product/')
    ? 'is-above-pdp'
    : location.pathname.startsWith('/checkout')
      ? 'is-above-checkout'
      : location.pathname === '/build-your-bundle'
        ? 'is-above-bundle'
        : '';

  return (
    <MotionConfig reducedMotion="user">
      {!isAdminRoute && <Navbar />}
      <Suspense fallback={<RouteLoader />}>
        <motion.div
          key={location.pathname}
          className="relative"
          initial={{ opacity: 0.01 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lookbook" element={<LookbookHero />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/product/:slug" element={<ProductDetail />} />
            <Route path="/build-your-bundle" element={<BuildYourBundle />} />
            <Route path="/combos" element={<Combos />} />
            <Route path="/try-on" element={<VirtualTryOn />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/track-order" element={<TrackOrder />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/orders" element={<ProtectedRoute><OrderHistory /></ProtectedRoute>} />
            <Route path="/account" element={<ProtectedRoute><CustomerDashboard /></ProtectedRoute>} />

            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="hero" element={<AdminHero />} />
              <Route path="design" element={<AdminDesign />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="inventory" element={<AdminInventory />} />
              <Route path="operations" element={<AdminOperations />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </Suspense>
      {!isAdminRoute && <Footer />}
      {showFloatingConcierge && (
        <AtelierAgentDrawer
          offsetClass={mobileFloatClass}
          hideFloatingButton={hideFloatingConcierge}
        />
      )}
    </MotionConfig>
  );
}

export default App;