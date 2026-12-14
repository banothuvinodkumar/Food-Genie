import { useEffect, useState } from "react";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";
const initial = { couponName: "", subTitle: "", details: "", minAmount: 100, maxDiscount: 100, discount: 10, expire: "" };
export default function AdminOffers() {
  const [offers, setOffers] = useState([]);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/v1/admin/offers").then(({ data }) => { if (active) setOffers(data.offers); }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load offers"); });
    return () => { active = false; };
  }, []);
  const create = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await api.post("/v1/coupon", { ...draft, expire: new Date(draft.expire).toISOString() });
      setOffers((offers) => [data.data, ...offers]); setDraft(initial); setNotice("Offer created.");
    } catch (error) { setError(error.response?.data?.message || "Unable to create offer"); }
    finally { setBusy(false); }
  };
  const remove = async (id) => {
    if (!window.confirm("Delete this offer?")) return;
    try { await api.delete("/v1/coupon/" + id); setOffers((offers) => offers.filter((offer) => offer._id !== id)); }
    catch (error) { setError(error.response?.data?.message || "Unable to delete offer"); }
  };
  return <AdminLayout title="Offers & coupons">
    {error && <Message variant="danger">{error}</Message>}{notice && <Message variant="success">{notice}</Message>}
    <form className="admin-panel" onSubmit={create}><h2>Create an offer</h2><div className="genie-filters">
      {Object.entries({ couponName: "Coupon code", subTitle: "Offer title", details: "Description", discount: "Discount (%)", minAmount: "Minimum subtotal (INR)", maxDiscount: "Maximum discount (INR)", expire: "Expires at" }).map(([key, label]) => <div key={key}><label htmlFor={"offer-" + key}>{label}</label>
        <input className="form-control" id={"offer-" + key} required type={key === "expire" ? "datetime-local" : ["discount", "minAmount", "maxDiscount"].includes(key) ? "number" : "text"} min={0} max={key === "discount" ? 100 : undefined} maxLength={key === "couponName" ? 50 : 300} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: ["discount", "minAmount", "maxDiscount"].includes(key) ? Number(event.target.value) : event.target.value })} /></div>)}
    </div><button className="btn btn-primary" disabled={busy}>{busy ? "Creating..." : "Create offer"}</button></form>
    <div className="admin-grid">{offers.map((offer) => <article className="admin-panel" key={offer._id}><h2>{offer.couponName}</h2><p>{offer.subTitle}</p><p>{offer.discount}% off, up to ₹{offer.maxDiscount ?? "no cap"}. Minimum subtotal ₹{offer.minAmount}.</p><p>Expires {new Date(offer.expire).toLocaleString()}</p><p>{new Date(offer.expire) > new Date() ? "Active" : "Expired"}</p><button className="btn btn-outline-danger" onClick={() => remove(offer._id)}>Delete offer</button></article>)}</div>
  </AdminLayout>;
}
