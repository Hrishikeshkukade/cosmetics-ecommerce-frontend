import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';

const NotFound = () => (
  <div>
    <Navbar />
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <p className="text-6xl font-bold text-pink-600">404</p>
      <h1 className="mt-4 text-2xl font-semibold text-gray-900">Page not found</h1>
      <p className="mt-2 text-gray-600">The page you are looking for does not exist or has moved.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="btn-primary">Go home</Link>
        <Link to="/products" className="px-6 py-3 rounded-full border border-gray-300 hover:bg-gray-50">
          Browse products
        </Link>
      </div>
    </div>
  </div>
);

export default NotFound;
