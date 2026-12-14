import api from "../../utils/api";
import { cartRequest, cartSuccess, cartFail, clearCart } from "../slices/cartSlice";
import { toast } from "react-toastify";
const message = (error) => error.response?.data?.message || "Unable to update cart. Please try again.";
export const fetchCartItems = () => async (dispatch) => {
  dispatch(cartRequest());
  try {
    const { data } = await api.get("/v1/eats/cart/get-cart");
    dispatch(cartSuccess(data.data));
  } catch (error) {
    if (error.response?.status === 401) dispatch(clearCart());
    else dispatch(cartFail(message(error)));
  }
};
export const addItemToCart = (foodItemId, restaurantId, quantity, replaceCart = false) => async (dispatch) => {
  dispatch(cartRequest());
  try {
    const { data } = await api.post("/v1/eats/cart/add-to-cart", { foodItemId, restaurantId, quantity, replaceCart });
    dispatch(cartSuccess(data.cart));
    return true;
  } catch (error) {
    dispatch(cartFail(message(error)));
    if (error.response?.status === 409 && window.confirm(message(error) + " Replace the current cart?")) {
      return dispatch(addItemToCart(foodItemId, restaurantId, quantity, true));
    }
    toast.error(message(error));
    return false;
  }
};
export const updateCartQuantity = (foodItemId, quantity) => async (dispatch) => {
  dispatch(cartRequest());
  try {
    const { data } = await api.post("/v1/eats/cart/update-cart-item", { foodItemId, quantity });
    dispatch(cartSuccess(data.cart));
  } catch (error) { dispatch(cartFail(message(error))); toast.error(message(error)); }
};
export const removeItemFromCart = (foodItemId) => async (dispatch) => {
  dispatch(cartRequest());
  try {
    const { data } = await api.delete("/v1/eats/cart/delete-cart-item", { data: { foodItemId } });
    dispatch(cartSuccess(data.cart));
  } catch (error) { dispatch(cartFail(message(error))); toast.error(message(error)); }
};
