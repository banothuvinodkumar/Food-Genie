import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";
export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/v1/admin/summary").then(({ data }) => { if (active) setData(data); }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load dashboard"); });
    return () => { active = false; };
  }, []);
  const money = (amount) => "₹" + amount.toFixed(2);
  const cards = data ? [["Orders", data.overview.orders], ["Collected revenue", money(data.overview.collectedRevenue)], ["Awaiting COD collection", money(data.overview.pendingCOD)], ["Customers", data.overview.customers], ["Active restaurants", data.overview.restaurants], ["Low-stock items", data.overview.lowStockItems], ["Active offers", data.overview.activeOffers], ["Automatically accepted orders", data.overview.automaticOrders]] : [];
  const peak = Math.max(1, ...(data?.daily || []).map((day) => day.orders));
  return <AdminLayout title="Business overview">
    {error && <Message variant="danger">{error}</Message>}
    {!data && !error && <p role="status">Loading business activity...</p>}
    {data && <>
      <dl className="stats-grid">{cards.map(([label, value]) => <div className="stat-card" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="admin-grid">
        <article className="admin-panel"><h2>Orders in the last 7 days</h2><p className="muted">Reporting timezone: Asia/Kolkata</p>
          {!data.daily.length && <p>No orders recorded in this period.</p>}
          {data.daily.map((day) => <div className="chart-row" key={day._id}><span>{day._id}</span><meter min={0} max={peak} value={day.orders} aria-label={"Orders on " + day._id} /><strong>{day.orders}</strong></div>)}
        </article>
        <article className="admin-panel"><h2>Order pipeline</h2>{!data.statuses.length && <p>No orders yet.</p>}
          {data.statuses.map((status) => <p className="pipeline-row" key={status._id}><span>{status._id}</span><strong>{status.count}</strong></p>)}
          <Link to="/admin/orders">Manage orders</Link>
        </article>
        <article className="admin-panel"><h2>Popular dishes</h2>{!data.popular.length && <p>Your popular dishes will appear after customers order.</p>}
          <ol>{data.popular.map((food) => <li key={food._id}>{food._id} <strong>{food.units} units</strong></li>)}</ol>
        </article>
        <article className="admin-panel"><h2>Automation activity</h2>
          <p>Automatically accepted orders: <strong>{data.overview.automaticOrders}</strong></p>
          <p>Admin status updates: <strong>{data.overview.manualUpdates}</strong></p>
          {data.recommendations.map((item) => <p key={item._id}>{item._id === "groq" ? "AI-ranked recommendation requests" : "Catalogue fallback requests"}: <strong>{item.requests}</strong></p>)}
          <p className="muted">Counters reflect recorded order and recommendation events.</p><Link to="/admin/activity">View activity log</Link>
        </article>
      </div>
    </>}
  </AdminLayout>;
}
