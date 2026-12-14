import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { myOrders } from "../../redux/actions/orderActions";
import Loader from "../layout/Loader";
import Message from "../Message";
export default function ListOrders() {
  const dispatch = useDispatch();
  const { loading, error, orders } = useSelector((state) => state.order);
  useEffect(() => { dispatch(myOrders()); }, [dispatch]);
  if (loading) return <Loader />;
  return <section className="my-5"><h1>My Orders</h1>
    {error && <Message variant="danger">{error}</Message>}
    {!error && !orders.length && <p>No orders yet. <Link to="/">Browse restaurants</Link></p>}
    {!!orders.length && <div className="table-responsive"><table className="table">
      <thead><tr><th>Restaurant</th><th>Items</th><th>Amount</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
      <tbody>{orders.map((order) => <tr key={order._id}>
        <td>{order.restaurant?.name || "Restaurant no longer available"}</td><td>{order.orderItems.reduce((total, item) => total + item.quantity, 0)}</td>
        <td>₹{order.finalTotal}</td><td>{order.orderStatus}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td>
        <td><Link to={"/eats/orders/" + order._id}>View</Link></td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}
