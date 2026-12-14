import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import "./App.css";
import Home from "./components/Home";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import Menu from "./components/Menu";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import Login from "./components/user/Login";
import Register from "./components/user/Register";
import Profile from "./components/user/Profile";
import UpdateProfile from "./components/user/UpdateProfile";
import PasswordRecovery from "./components/user/PasswordRecovery";
import Cart from "./components/cart/Cart";
import Checkout from "./components/cart/Checkout";
import OrderSuccess from "./components/cart/OrderSuccess";
import ListOrders from "./components/order/ListOrders";
import OrderDetails from "./components/order/OrderDetails";
import AdminOrders from "./components/order/AdminOrders";
import Genie from "./components/Genie";
import AdminDashboard from "./components/admin/AdminDashboard";
import AdminInventory from "./components/admin/AdminInventory";
import AdminRestaurants, { AdminRestaurantEdit } from "./components/admin/AdminRestaurants";
import AdminUsers from "./components/admin/AdminUsers";
import AdminOffers from "./components/admin/AdminOffers";
import AdminActivity from "./components/admin/AdminActivity";
import { loadUser } from "./redux/actions/userActions";
import { fetchCartItems } from "./redux/actions/cartActions";
import { clearCart } from "./redux/slices/cartSlice";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export default function App() {
  const dispatch = useDispatch();
  const { user, initialized } = useSelector((state) => state.user);
  const userId = user?._id;
  useEffect(() => { dispatch(loadUser()); }, [dispatch]);
  useEffect(() => {
    if (!initialized) return;
    if (userId) dispatch(fetchCartItems());
    else dispatch(clearCart());
  }, [dispatch, initialized, userId]);
  const protectedPage = (element, admin = false) => <ProtectedRoute admin={admin}>{element}</ProtectedRoute>;
  return <BrowserRouter>
    <ToastContainer />
    <Header />
    <main className="container container-fluids">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/restaurants" element={<Navigate to="/" replace />} />
        <Route path="/eats/stores/search/:keyword" element={<Home />} />
        <Route path="/eats/stores/:id/menus" element={<Menu />} />
        <Route path="/users/login" element={<Login />} />
        <Route path="/users/signup" element={<Register />} />
        <Route path="/login" element={<Navigate to="/users/login" replace />} />
        <Route path="/signup" element={<Navigate to="/users/signup" replace />} />
        <Route path="/users/forgetPassword" element={<PasswordRecovery />} />
        <Route path="/users/resetPassword/:token" element={<PasswordRecovery reset />} />
        <Route path="/users/me" element={protectedPage(<Profile />)} />
        <Route path="/users/me/update" element={protectedPage(<UpdateProfile />)} />
        <Route path="/cart" element={protectedPage(<Cart />)} />
        <Route path="/checkout" element={protectedPage(<Checkout />)} />
        <Route path="/genie" element={protectedPage(<Genie />)} />
        <Route path="/success" element={protectedPage(<OrderSuccess />)} />
        <Route path="/orders" element={<Navigate to="/eats/orders/me/myOrders" replace />} />
        <Route path="/eats/orders/me/myOrders" element={protectedPage(<ListOrders />)} />
        <Route path="/eats/orders/:id" element={protectedPage(<OrderDetails />)} />
        <Route path="/admin/orders" element={protectedPage(<AdminOrders />, true)} />
        <Route path="/admin" element={protectedPage(<AdminDashboard />, true)} />
        <Route path="/admin/inventory" element={protectedPage(<AdminInventory />, true)} />
        <Route path="/admin/restaurants" element={protectedPage(<AdminRestaurants />, true)} />
        <Route path="/admin/restaurants/:id/edit" element={protectedPage(<AdminRestaurantEdit />, true)} />
        <Route path="/admin/users" element={protectedPage(<AdminUsers />, true)} />
        <Route path="/admin/offers" element={protectedPage(<AdminOffers />, true)} />
        <Route path="/admin/activity" element={protectedPage(<AdminActivity />, true)} />
        <Route path="*" element={<section className="my-5"><h1>Page not found</h1><Link to="/">Browse restaurants</Link></section>} />
      </Routes>
    </main>
    <Footer />
  </BrowserRouter>;
}
