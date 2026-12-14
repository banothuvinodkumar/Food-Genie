import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../../redux/actions/userActions";
import Search from "./Search";
export default function Header() {
  const { user } = useSelector((state) => state.user);
  const { cartItems } = useSelector((state) => state.cart);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const signOut = async () => {
    if (await dispatch(logout())) { setOpen(false); navigate("/"); }
  };
  return <header className="app-header">
    <Link to="/" aria-label="AI Food Genie home" className="genie-brand"><img src="/images/genie-mark.svg" alt="" className="genie-mark" /><span>AI Food Genie</span></Link>
    <Search />
    <nav aria-label="Main navigation">
      <Link to="/">Restaurants</Link>
      <Link to="/genie">Food Genie</Link>
      <Link to="/cart">Cart ({cartItems.reduce((sum, item) => sum + item.quantity, 0)})</Link>
      {user?.role === "admin" && <Link to="/admin">Admin dashboard</Link>}
      {user ? <>
        <button className="btn btn-light" onClick={() => setOpen(!open)} aria-expanded={open}>Account: {user.name}</button>
        {open && <div className="account-menu">
          <Link to="/eats/orders/me/myOrders" onClick={() => setOpen(false)}>My Orders</Link>
          <Link to="/users/me" onClick={() => setOpen(false)}>Profile</Link>
          <Link to="/genie" onClick={() => setOpen(false)}>Taste preferences</Link>
          {user.role === "admin" && <Link to="/admin" onClick={() => setOpen(false)}>Business dashboard</Link>}
          {user.role === "admin" && <Link to="/admin/orders" onClick={() => setOpen(false)}>Manage Orders</Link>}
          <button className="btn btn-link" onClick={signOut}>Logout</button>
        </div>}
      </> : <Link to="/users/login" className="btn btn-light">Login</Link>}
    </nav>
  </header>;
}
