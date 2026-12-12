import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import ProtectedRoute from './components/ProtectedRoute';
import ChatWidget from './components/ChatWidget';
import Home from './pages/Home';

// Everything except the home page is loaded on demand, so the first visit
// downloads only what it needs (the admin area and its charts are the largest part).
const Products = lazy(() => import('./pages/Products'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Orders = lazy(() => import('./pages/Orders'));
const OrderDetails = lazy(() => import('./pages/OrderDetails'));
const Profile = lazy(() => import('./pages/Profile'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const NotFound = lazy(() => import('./pages/NotFound'));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center" role="status" aria-label="Loading">
    <div className="h-10 w-10 rounded-full border-4 border-pink-200 border-t-pink-600 animate-spin" />
  </div>
);

const authed = (element) => <ProtectedRoute>{element}</ProtectedRoute>;
const adminOnly = (element) => <ProtectedRoute adminOnly>{element}</ProtectedRoute>;

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/:id" element={<ProductDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/checkout" element={authed(<Checkout />)} />
                <Route path="/orders" element={authed(<Orders />)} />
                <Route path="/orders/:id" element={authed(<OrderDetails />)} />
                <Route path="/profile" element={authed(<Profile />)} />
                <Route path="/wishlist" element={authed(<Wishlist />)} />
                <Route path="/admin/orders/:id" element={adminOnly(<OrderDetails />)} />
                <Route path="/admin/*" element={adminOnly(<AdminDashboard />)} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </CartProvider>
          <ChatWidget />
        </WishlistProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
