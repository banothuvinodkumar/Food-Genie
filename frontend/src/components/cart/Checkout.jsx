import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import api from "../../utils/api";
import { clearCart } from "../../redux/slices/cartSlice";
import { createOrderSuccess } from "../../redux/slices/orderSlice";
import Message from "../Message";
export default function Checkout() {
  const { cartItems } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.user);
  const [deliveryInfo, setDeliveryInfo] = useState({ address: "", city: "", phoneNo: user?.phoneNumber || "", postalCode: "", country: "IN" });
  const [method, setMethod] = useState("cod");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [offer, setOffer] = useState(null);
  const [offerError, setOfferError] = useState("");
  const [applying, setApplying] = useState(false);
  const key = useRef(crypto.randomUUID());
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const total = offer?.finalTotal ?? cartItems.reduce((sum, item) => sum + item.foodItem.price * item.quantity, 0) + 55;
  const applyOffer = async () => {
    setApplying(true); setOfferError(""); setOffer(null);
    try { const { data } = await api.post("/v1/coupon/validate", { couponCode: code }); setOffer(data.data); }
    catch (error) { setOfferError(error.response?.data?.message || "Unable to apply this offer"); }
    finally { setApplying(false); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (method === "stripe") {
        const { data } = await api.post("/v1/payment/process", { couponCode: offer?.couponName });
        window.location.assign(data.url);
      } else {
        const { data } = await api.post("/v1/eats/orders/new", { deliveryInfo, paymentMethod: "cod", idempotencyKey: key.current, couponCode: offer?.couponName });
        dispatch(createOrderSuccess(data.order));
        dispatch(clearCart());
        navigate("/success?order_id=" + data.order._id, { replace: true });
      }
    } catch (error) {
      setError(error.response?.data?.message || "Checkout failed. Please try again.");
      setBusy(false);
    }
  };
  if (!cartItems.length) return <section className="my-5"><h1>Checkout</h1><p>Your cart is empty.</p><Link to="/">Browse restaurants</Link></section>;
  return <section className="checkout-page my-5">
    <h1>Checkout</h1><p>Total including delivery: <strong>₹{total.toFixed(2)}</strong></p>
    {error && <Message variant="danger">{error}</Message>}
    <form onSubmit={submit}>
      <div className="admin-panel"><label htmlFor="checkout-coupon">Coupon code</label>
        <div className="d-flex" style={{ gap: 8 }}><input id="checkout-coupon" className="form-control" maxLength={50} disabled={busy || applying} value={code} onChange={(event) => { setCode(event.target.value); setOffer(null); setOfferError(""); }} /><button type="button" className="btn btn-outline-primary" disabled={busy || applying || !code.trim()} onClick={applyOffer}>{applying ? "Applying..." : "Apply offer"}</button></div>
        {offerError && <p className="text-danger" role="alert">{offerError}</p>}
        {offer && <p className="text-success mt-2">{offer.couponName} applied: save ₹{offer.discount.toFixed(2)} <button type="button" className="btn btn-link" onClick={() => { setOffer(null); setCode(""); }}>Remove offer</button></p>}
      </div>
      <fieldset disabled={busy}><legend>Payment method</legend>
        <label><input type="radio" name="payment" value="cod" checked={method === "cod"} onChange={() => setMethod("cod")} /> Cash on delivery</label>
        <label><input type="radio" name="payment" value="stripe" checked={method === "stripe"} onChange={() => setMethod("stripe")} /> Pay online with Stripe</label>
      </fieldset>
      {method === "cod" ? <fieldset disabled={busy}><legend>Delivery details</legend>
        {Object.entries({ address: "Address", city: "City", phoneNo: "Phone number", postalCode: "Postal code" }).map(([field, label]) => <div className="form-group" key={field}>
          <label htmlFor={"delivery-" + field}>{label}</label>
          <input className="form-control" id={"delivery-" + field} name={field} value={deliveryInfo[field]} required maxLength={field === "address" ? 200 : 50} onChange={(event) => setDeliveryInfo({ ...deliveryInfo, [field]: event.target.value })} />
        </div>)}
        <p>Country: India</p>
      </fieldset> : <p>Stripe will collect your delivery address and payment details securely.</p>}
      <button className="btn btn-primary" disabled={busy || applying}>{busy ? "Processing..." : method === "cod" ? "Place Order" : "Continue to Stripe"}</button>
      <Link className="btn btn-link" to="/cart">Back to cart</Link>
    </form>
  </section>;
}
