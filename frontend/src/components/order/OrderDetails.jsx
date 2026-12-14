import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getOrderDetails } from "../../redux/actions/orderActions";
import Loader from "../layout/Loader";
import Message from "../Message";
export default function OrderDetails() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.user);
  const { loading, error, order } = useSelector((state) => state.order);
  useEffect(() => { dispatch(getOrderDetails(id)); }, [dispatch, id]);
  if (loading) return <Loader />;
  if (error) return <section className="my-5"><Message variant="danger">{error}</Message><Link to="/eats/orders/me/myOrders">Back to orders</Link></section>;
  if (!order || order._id !== id) return <Loader />;
  const delivery = order.deliveryInfo;
  return <section className="my-5"><h1>Order #{order._id}</h1>
    <h2>{order.restaurant?.name || "Restaurant no longer available"}</h2>
    <div className="order-summary"><h3>Delivery Info</h3>
      <p>{order.user?.name}</p><p>{delivery.phoneNo}</p>
      <p>{[delivery.address, delivery.city, delivery.postalCode, delivery.country].filter(Boolean).join(", ")}</p>
      <p>Order status: <strong>{order.orderStatus}</strong></p>
      <p>Payment: <strong>{order.paymentInfo?.status === "paid" ? "PAID" : order.paymentMethod === "cod" ? "Cash on delivery" : "NOT PAID"}</strong></p>
    </div>
    <h3>Order Items</h3>
    {order.orderItems.map((item) => <article className="cart-line" key={item._id}>
      <img src={item.image} alt={item.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/images/menu-food.png"; }} />
      <div><h4>{item.name}</h4><p>{item.quantity} × ₹{item.price.toFixed(2)}</p></div>
    </article>)}
    <div className="order-summary"><p>Items: ₹{order.itemsPrice.toFixed(2)}</p>{order.discountPrice > 0 && <p>Offer {order.couponCode}: −₹{order.discountPrice.toFixed(2)}</p>}<p>Delivery: ₹{order.deliveryCharge.toFixed(2)}</p><h3>Total: ₹{order.finalTotal.toFixed(2)}</h3></div>
    <Link to={user?.role === "admin" ? "/admin/orders" : "/eats/orders/me/myOrders"}>Back to orders</Link>
  </section>;
}
