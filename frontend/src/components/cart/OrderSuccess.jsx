import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { createOrder, getOrderDetails } from "../../redux/actions/orderActions";
import { fetchCartItems } from "../../redux/actions/cartActions";
import Loader from "../layout/Loader";
import Message from "../Message";
export default function OrderSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const orderId = params.get("order_id");
  const called = useRef("");
  const dispatch = useDispatch();
  const { order, error, loading } = useSelector((state) => state.order);
  useEffect(() => {
    const reference = sessionId || orderId;
    if (!reference || called.current === reference) return;
    called.current = reference;
    if (sessionId) dispatch(createOrder(sessionId));
    else dispatch(getOrderDetails(orderId));
  }, [dispatch, sessionId, orderId]);
  useEffect(() => {
    if (order && (order._id === orderId || order.checkoutSessionId === sessionId)) dispatch(fetchCartItems());
  }, [dispatch, order, orderId, sessionId]);
  const matches = order && (order._id === orderId || (sessionId && order.checkoutSessionId === sessionId));
  if (loading) return <Loader />;
  if (error) return <section className="my-5"><Message variant="danger">{error}</Message><Link to="/cart">Back to cart</Link></section>;
  if (!matches) return <section className="my-5"><h1>No confirmed order</h1><Link to="/cart">Return to your cart</Link></section>;
  return <section className="my-5 text-center"><h1>Order placed successfully</h1>
    <p>Order #{order._id}</p>
    <p>{order.paymentMethod === "cod" ? "Pay on delivery: ₹" + order.finalTotal.toFixed(2) : "Payment received"}</p>
    <Link className="btn btn-primary" to={"/eats/orders/" + order._id}>View order</Link>
    <Link className="btn btn-link" to="/eats/orders/me/myOrders">Go to Orders</Link>
  </section>;
}
