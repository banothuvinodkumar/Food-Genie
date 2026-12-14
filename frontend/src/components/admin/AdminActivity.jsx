import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";
const labels = { order_accepted: "Order accepted", inventory_deducted: "Stock deducted", payment_verified: "Online payment verified", cod_recorded: "Cash on delivery recorded", cart_cleared: "Cart cleared", status_updated: "Order status updated" };
export default function AdminActivity() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/v1/admin/activity").then(({ data }) => { if (active) setEvents(data.events); }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load activity"); });
    return () => { active = false; };
  }, []);
  return <AdminLayout title="Order activity">
    {error && <Message variant="danger">{error}</Message>}
    {!events.length && !error && <p>No tracked activity yet. New orders and status changes will appear here.</p>}
    <ol className="activity-list">{events.map((event) => <li key={event._id}>
      <p><strong>{event.actor === "system" ? "Automatic workflow" : event.user?.name || "Administrator"}</strong> · {new Date(event.createdAt).toLocaleString()}</p>
      <p>{event.actions.map((action) => labels[action] || action).join(" · ")}</p>
      {event.previousStatus && <p>{event.previousStatus} → {event.status}</p>}
      {event.order && <Link to={"/eats/orders/" + event.order._id}>View order</Link>}
    </li>)}</ol>
  </AdminLayout>;
}
