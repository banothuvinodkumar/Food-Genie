import { useEffect, useState } from "react";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";
import { useSearchParams } from "react-router-dom";
function InventoryRow({ item, cuisines, onSave }) {
  const [draft, setDraft] = useState({ stock: item.stock, price: item.price, dietaryType: item.dietaryType, spiceLevel: item.spiceLevel, cuisine: item.cuisine });
  const [busy, setBusy] = useState(false);
  const update = async () => { setBusy(true); try { await onSave(item._id, draft); } finally { setBusy(false); } };
  return <tr><td><strong>{item.name}</strong><small className="d-block">{item.restaurant?.name}</small><small className={item.stock === 0 ? "text-danger" : item.stock <= 5 ? "text-warning" : "text-success"}>{item.stock === 0 ? "Out of stock" : item.stock <= 5 ? "Low stock" : "In stock"}</small></td>
    <td><input aria-label={"Stock for " + item.name} type="number" min={0} max={100000} className="form-control" value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: Number(event.target.value) })} /></td>
    <td><input aria-label={"Price for " + item.name} type="number" min={0} step="0.01" className="form-control" value={draft.price} onChange={(event) => setDraft({ ...draft, price: Number(event.target.value) })} /></td>
    <td><select aria-label={"Diet for " + item.name} className="form-control" value={draft.dietaryType} onChange={(event) => setDraft({ ...draft, dietaryType: event.target.value })}>{["vegetarian", "non-vegetarian", "unknown"].map((value) => <option key={value}>{value}</option>)}</select>
      <select aria-label={"Spice for " + item.name} className="form-control mt-1" value={draft.spiceLevel} onChange={(event) => setDraft({ ...draft, spiceLevel: event.target.value })}>{["mild", "medium", "hot", "unknown"].map((value) => <option key={value}>{value}</option>)}</select></td>
    <td><select aria-label={"Cuisine for " + item.name} className="form-control" value={draft.cuisine} onChange={(event) => setDraft({ ...draft, cuisine: event.target.value })}>{cuisines.map((value) => <option key={value}>{value}</option>)}</select></td>
    <td><button className="btn btn-primary" disabled={busy} onClick={update}>{busy ? "Saving..." : "Save"}</button></td></tr>;
}
export default function AdminInventory() {
  const [params, setParams] = useSearchParams();
  const restaurantId = params.get("restaurant") || "";
  const [items, setItems] = useState([]);
  const [cuisines, setCuisines] = useState([]);
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.get("/v1/admin/inventory").then(({ data }) => { if (active) { setItems(data.items); setCuisines(data.cuisines); } }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load inventory"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const save = async (id, changes) => {
    setError(""); setNotice("");
    try {
      const { data } = await api.patch("/v1/admin/inventory/" + id, changes);
      setItems((items) => items.map((item) => item._id === id ? data.item : item));
      setNotice("Inventory updated.");
    } catch (error) { setError(error.response?.data?.message || "Unable to save item"); }
  };
  const restaurants = [...new Map(items.filter((item) => item.restaurant).map((item) => [item.restaurant._id, item.restaurant])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const visible = items.filter((item) => (!restaurantId || item.restaurant?._id === restaurantId) && item.name.toLowerCase().includes(search.toLowerCase()) && (!lowStock || item.stock <= 5));
  return <AdminLayout title="Inventory & menu pricing">
    {error && <Message variant="danger">{error}</Message>}{notice && <Message variant="success">{notice}</Message>}
    <div className="admin-toolbar"><input className="form-control" aria-label="Search inventory" placeholder="Find a dish..." value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="form-control" aria-label="Filter stock by restaurant" value={restaurantId} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.value) next.set("restaurant", event.target.value); else next.delete("restaurant"); setParams(next); }}><option value="">All restaurants</option>{restaurants.map((restaurant) => <option key={restaurant._id} value={restaurant._id}>{restaurant.name}</option>)}</select>
      <label><input type="checkbox" checked={lowStock} onChange={(event) => setLowStock(event.target.checked)} /> Low stock only</label></div>
    {!loading && <p>{visible.length} dishes shown. Set stock to 0 to make a dish unavailable for ordering.</p>}
    {loading ? <p role="status">Loading inventory...</p> : <div className="table-responsive"><table className="table admin-table"><thead><tr><th>Dish / restaurant</th><th>Stock</th><th>Price (INR)</th><th>Diet / spice</th><th>Cuisine</th><th>Action</th></tr></thead>
      <tbody>{visible.map((item) => <InventoryRow key={item._id} item={item} cuisines={cuisines} onSave={save} />)}</tbody></table>{!visible.length && <p>No matching dishes.</p>}</div>}
  </AdminLayout>;
}
