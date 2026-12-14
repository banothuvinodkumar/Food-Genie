import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import Loader from "./Loader";
export default function ProtectedRoute({ children, admin = false }) {
  const { initialized, loading, isAuthenticated, user } = useSelector((state) => state.user);
  const location = useLocation();
  if (!initialized || loading) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/users/login" state={{ from: location.pathname + location.search }} replace />;
  if (admin && user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}
