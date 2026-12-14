import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";

export default function AdminRestaurants() {
  const [restaurants, setRestaurants] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/v1/eats/stores").then(({ data }) => { if (active) setRestaurants(data.restaurants); })
      .catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load restaurants"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const visible = restaurants.filter((restaurant) => (restaurant.name + " " + restaurant.address).toLowerCase().includes(search.toLowerCase()));
  return <AdminLayout title="Manage restaurants">
    <p>Edit restaurant details, open its menu, manage its stock or view its orders.</p>
    <div className="admin-toolbar"><input className="form-control" aria-label="Search managed restaurants" placeholder="Search name or address..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
    {error && <Message variant="danger">{error}</Message>}
    {loading ? <p role="status">Loading restaurants...</p> : <div className="table-responsive"><table className="table admin-table"><thead><tr><th>Restaurant</th><th>Address</th><th>Manage</th></tr></thead><tbody>
      {visible.map((restaurant) => <tr key={restaurant._id}><td><strong>{restaurant.name}</strong><small className="d-block">{restaurant.isVeg ? "Pure vegetarian" : "Veg & non-veg"}</small></td><td>{restaurant.address}</td><td><div className="admin-action-links">
        <Link to={`/admin/restaurants/${restaurant._id}/edit`}>Edit restaurant</Link><Link to={`/eats/stores/${restaurant._id}/menus`}>Manage menu</Link><Link to={`/admin/inventory?restaurant=${restaurant._id}`}>Manage stock</Link><Link to={`/admin/orders?restaurant=${restaurant._id}`}>Manage orders</Link>
      </div></td></tr>)}
    </tbody></table>{!visible.length && !error && <p>No matching restaurants.</p>}</div>}
  </AdminLayout>;
}

export function AdminRestaurantEdit() {
  const { id } = useParams();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const toDraft = (restaurant) => ({ name: restaurant.name, address: restaurant.address, isVeg: restaurant.isVeg, longitude: restaurant.location.coordinates[0], latitude: restaurant.location.coordinates[1], imageUrl: restaurant.images?.[0]?.url || "", images: restaurant.images || [] });
  useEffect(() => {
    let active = true;
    api.get("/v1/eats/stores/" + id).then(({ data }) => { if (active) setDraft(toDraft(data.data)); })
      .catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load restaurant"); });
    return () => { active = false; };
  }, [id]);
  const change = (event) => setDraft({ ...draft, [event.target.name]: event.target.type === "checkbox" ? event.target.checked : event.target.value });
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await api.patch("/v1/eats/stores/" + id, {
        name: draft.name, address: draft.address, isVeg: draft.isVeg,
        location: { type: "Point", coordinates: [Number(draft.longitude), Number(draft.latitude)] },
        images: [{ public_id: draft.images[0]?.url === draft.imageUrl ? draft.images[0].public_id : "restaurant-cover", url: draft.imageUrl }, ...draft.images.slice(1)],
      });
      setDraft(toDraft(data.data)); setNotice("Restaurant updated.");
    } catch (error) { setError(error.response?.data?.message || "Unable to save restaurant"); }
    finally { setBusy(false); }
  };
  return <AdminLayout title="Edit restaurant">
    <Link to="/admin/restaurants">Back to restaurants</Link>
    {error && <Message variant="danger">{error}</Message>}{notice && <Message variant="success">{notice}</Message>}
    {!draft ? !error && <p role="status">Loading restaurant...</p> : <form className="admin-restaurant-form mt-4" onSubmit={save}>
      <div className="admin-form-grid">
        <div><label htmlFor="edit-restaurant-name">Restaurant name</label><input className="form-control" id="edit-restaurant-name" name="name" value={draft.name} onChange={change} maxLength={100} required /></div>
        <div><label htmlFor="edit-restaurant-address">Restaurant address</label><textarea className="form-control" id="edit-restaurant-address" name="address" value={draft.address} onChange={change} maxLength={500} rows={3} required /></div>
        <div><label htmlFor="edit-restaurant-longitude">Longitude</label><input className="form-control" id="edit-restaurant-longitude" name="longitude" type="number" step="any" min={-180} max={180} value={draft.longitude} onChange={change} required /></div>
        <div><label htmlFor="edit-restaurant-latitude">Latitude</label><input className="form-control" id="edit-restaurant-latitude" name="latitude" type="number" step="any" min={-90} max={90} value={draft.latitude} onChange={change} required /></div>
        <div className="admin-form-wide"><label htmlFor="edit-restaurant-image">Cover image URL or local path</label><input className="form-control" id="edit-restaurant-image" name="imageUrl" value={draft.imageUrl} onChange={change} maxLength={2048} required /></div>
      </div>
      <label className="d-block my-3"><input name="isVeg" type="checkbox" checked={draft.isVeg} onChange={change} /> Pure vegetarian restaurant</label>
      <div className="admin-action-links"><button className="btn btn-primary" disabled={busy} type="submit">{busy ? "Saving..." : "Save restaurant"}</button><Link to={`/eats/stores/${id}/menus`}>View menu</Link><Link to={`/admin/inventory?restaurant=${id}`}>Manage stock</Link><Link to={`/admin/orders?restaurant=${id}`}>Manage orders</Link></div>
    </form>}
  </AdminLayout>;
}
