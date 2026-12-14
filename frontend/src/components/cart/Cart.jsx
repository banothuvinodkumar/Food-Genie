import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { removeItemFromCart, updateCartQuantity } from "../../redux/actions/cartActions";
import Message from "../Message";
export default function Cart() {
  const dispatch = useDispatch();
  const { cartItems, restaurant, loading, error } = useSelector((state) => state.cart);
  const total = cartItems.reduce((sum, item) => sum + item.foodItem.price * item.quantity, 0);
  return <section className="my-5">
    <h1>Your Cart</h1>
    {error && <Message variant="danger">{error}</Message>}
    {!cartItems.length ? <><p>Your cart is empty.</p><Link to="/">Browse restaurants</Link></> : <>
      <h2>{restaurant?.name}</h2>
      {cartItems.map(({ foodItem: food, quantity }) => <article className="cart-line" key={food._id}>
        <img src={food.images?.[0]?.url || "/images/menu-food.png"} alt={food.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/images/menu-food.png"; }} />
        <div><h3>{food.name}</h3><p>₹{food.price.toFixed(2)}</p></div>
        <div className="quantity-controls">
          <button className="btn btn-outline-secondary" aria-label={"Decrease " + food.name} disabled={loading || quantity <= 1} onClick={() => dispatch(updateCartQuantity(food._id, quantity - 1))}>−</button>
          <span aria-label={"Quantity for " + food.name}>{quantity}</span>
          <button className="btn btn-outline-secondary" aria-label={"Increase " + food.name} disabled={loading || quantity >= food.stock} onClick={() => dispatch(updateCartQuantity(food._id, quantity + 1))}>+</button>
        </div>
        <button className="btn btn-outline-danger" disabled={loading} onClick={() => dispatch(removeItemFromCart(food._id))}>Remove</button>
      </article>)}
      <div className="order-summary">
        <p>Items: ₹{total.toFixed(2)}</p><p>Delivery: ₹55.00</p><h3>Total: ₹{(total + 55).toFixed(2)}</h3>
        <Link className="btn btn-primary" to="/checkout">Check Out</Link>
      </div>
    </>}
  </section>;
}
