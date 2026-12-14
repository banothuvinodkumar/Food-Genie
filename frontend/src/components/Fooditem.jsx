import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faIndianRupeeSign } from "@fortawesome/free-solid-svg-icons";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, Link } from "react-router-dom";
import {
  addItemToCart,
  updateCartQuantity,
  removeItemFromCart,
} from "../redux/actions/cartActions";
import api from "../utils/api";
import { getMenus } from "../redux/actions/menuActions";

const Fooditem = ({ fooditem, restaurant, recommendationReason, restaurantName }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  //state (Redux Toolkit user slice)
  const { user } = useSelector((state) => state.user);
  const isAuthenticated = !!user;

  //cart from slice
  const { cartItems, loading } = useSelector((state) => state.cart);

  const cartItem = cartItems.find((item) => item.foodItem?._id === fooditem._id);
  const quantity = cartItem?.quantity || 1;
  const showButtons = Boolean(cartItem);

  // ➖ decrease
  const decreaseQty = () => {
    if (quantity > 1) {
      const newQuantity = quantity - 1;

      //params
      dispatch(updateCartQuantity(fooditem._id, newQuantity));
    } else {
      dispatch(removeItemFromCart(fooditem._id));
    }
  };

  // ➕ increase
  const increaseQty = () => {
    if (quantity < fooditem.stock) {
      const newQuantity = quantity + 1;

      dispatch(updateCartQuantity(fooditem._id, newQuantity));
    } else {
      alert("Exceeded stock limit");
    }
  };

  //add to cart
  const addToCartHandler = () => {
    if (!isAuthenticated) {
      return navigate("/users/login", { state: { from: `/eats/stores/${restaurant}/menus` } });
    }

    dispatch(addItemToCart(fooditem._id, restaurant, quantity));
  };

  return (
    <div className="col-sm-12 col-md-6 col-lg-3 my-3">
      <div className="card p-3 rounded">
        <img
          className="card-img-top mx-auto food-image"
          src={fooditem.images?.[0]?.url || "/images/menu-food.png"}
          onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/images/menu-food.png"; }}
          alt={fooditem.name}
        />

        <div className="card-body d-flex flex-column">
          <h5 className="card-title">{fooditem.name}</h5>
          {restaurantName && <Link className="recommended-store" to={`/eats/stores/${restaurant}/menus`}>{restaurantName}</Link>}
          {recommendationReason && <p className="recommendation-reason">{recommendationReason}</p>}

          <p className="fooditem_des">{fooditem.description}</p>

          <p className="card-text">
            <FontAwesomeIcon icon={faIndianRupeeSign} size="xs" />
            {fooditem.price}
          </p>

          {!showButtons ? (
          
            (!isAuthenticated || user?.role !== "admin") && (
              <button
              id="cart_btn"
              className="btn btn-primary ml-4"
              disabled={loading || fooditem.stock === 0}
              onClick={addToCartHandler}
            >
              Add to Cart
            </button>
            )
          ) : (
            <div className="stockCounter d-inline">
              <button type="button" disabled={loading} aria-label={"Decrease " + fooditem.name} className="btn btn-danger minus" onClick={decreaseQty}>
                -
              </button>

              <input
                type="number"
                className="form-control count d-inline"
                value={quantity}
                readOnly
              />

              <button type="button" disabled={loading || quantity >= fooditem.stock} aria-label={"Increase " + fooditem.name} className="btn btn-primary plus" onClick={increaseQty}>
                +
              </button>
            </div>
          )}

          <hr />

          <p>
            Status:
            <span
              className={
                fooditem.stock > 0 ? "greenColor" : "redColor"
              }
            >
              {fooditem.stock > 0 ? "In Stock" : "Out of Stock"}
            </span>
          </p>

          {/* ADMIN DELETE */}
          {isAuthenticated && user?.role === "admin" && (
            <button
              className="btn btn-danger btn-sm mt-2"
              onClick={async () => {
                if (!window.confirm("Delete this food item?")) return;

                try {
                  await api.delete(`/v1/eats/item/${fooditem._id}`, {
                    withCredentials: true,
                  });

                  if (restaurant) {
                    dispatch(getMenus(restaurant));
                  }
                } catch (err) {
                  console.error(err);
                  alert(
                    err.response?.data?.message || "Unable to delete item"
                  );
                }
              }}
            >
              Delete
            </button>
          )} 
        </div>
      </div>
    </div>
  );
};

export default Fooditem;
