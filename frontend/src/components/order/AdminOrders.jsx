import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../utils/api";
import Message from "../Message";
import AdminLayout from "../admin/AdminLayout";
const statuses = ["Processing", "Preparing", "Out for delivery", "Delivered"];
export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const restaurantId = params.get("restaurant") || "";
  useEffect(() => {
    let active = true;
    api.get("/v1/eats/orders/admin/all").then(({ data }) => { if (active) setOrders(data.orders); }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load orders"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const update = async (id, nextStatus) => {
    setBusy(id); setError(""); setNotice("");
    try {
      const { data } = await api.patch("/v1/eats/orders/" + id + "/status", { status: nextStatus });
      setOrders((orders) => orders.map((order) => order._id === id ? { ...order, ...data.order, user: order.user, restaurant: order.restaurant } : order));
      setNotice("Order status updated.");
    } catch (error) { setError(error.response?.data?.message || "Unable to update order"); }
    finally { setBusy(""); }
  };
  const restaurants = [...new Map(orders.filter((order) => order.restaurant).map((order) => [order.restaurant._id, order.restaurant])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const visible = orders.filter((order) => (!restaurantId || order.restaurant?._id === restaurantId) && (!status || order.orderStatus === status) && [order._id, order.user?.name, order.user?.email, order.restaurant?.name].some((value) => value?.toLowerCase().includes(search.toLowerCase())));
  return <AdminLayout title="Manage Orders">
    {error && <Message variant="danger">{error}</Message>}{notice && <Message variant="success">{notice}</Message>}
    <div className="admin-toolbar"><input className="form-control" aria-label="Search orders" placeholder="Order ID, customer or restaurant..." value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="form-control" aria-label="Filter orders by restaurant" value={restaurantId} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.value) next.set("restaurant", event.target.value); else next.delete("restaurant"); setParams(next); }}><option value="">All restaurants</option>{restaurants.map((restaurant) => <option key={restaurant._id} value={restaurant._id}>{restaurant.name}</option>)}{restaurantId && !restaurants.some((restaurant) => restaurant._id === restaurantId) && <option value={restaurantId}>Selected restaurant (no orders)</option>}</select>
      <select className="form-control" aria-label="Filter orders by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{[...statuses, "Cancelled"].map((value) => <option key={value}>{value}</option>)}</select>
    </div>
    {loading ? <p role="status">Loading orders...</p> : !visible.length ? <p>{orders.length ? "No orders match these filters." : "No orders yet."}</p> : <p>{visible.length} orders shown</p>}
    {visible.map((order) => <article className="order-summary" key={order._id}>
      <div className="admin-order-heading"><Link to={"/eats/orders/" + order._id}>Order #{order._id}</Link><strong>₹{order.finalTotal.toFixed(2)}</strong></div>
      <p>{order.user?.name || "Customer"} · {order.restaurant?.name || "Restaurant unavailable"}</p>
      <p>Placed {new Date(order.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} (IST)</p>
      <ul>{order.orderItems.map((item) => <li key={item._id || item.fooditem}>{item.quantity} × {item.name}</li>)}</ul>
      <p>Payment: <strong>{order.paymentMethod === "cod" ? "Cash on delivery" : "Stripe"}</strong> · {order.paymentInfo?.status === "paid" ? "Paid" : "Awaiting payment"}</p>
      <p>Deliver to: {[order.deliveryInfo.address, order.deliveryInfo.city, order.deliveryInfo.postalCode].filter(Boolean).join(", ")} · {order.deliveryInfo.phoneNo}</p>
      <label htmlFor={"status-" + order._id}>Order status</label>
      <select disabled={busy === order._id || ["Delivered", "Cancelled"].includes(order.orderStatus)} className="form-control" id={"status-" + order._id} value={order.orderStatus} onChange={(event) => update(order._id, event.target.value)}>
        {(order.orderStatus === "Cancelled" ? ["Cancelled"] : statuses).map((value) => <option key={value} disabled={statuses.indexOf(value) < statuses.indexOf(order.orderStatus)}>{value}</option>)}
      </select>
      {busy === order._id && <p role="status">Updating order...</p>}
    </article>)}
  </AdminLayout>;
}
