import api from "../../utils/api";
import { loginRequest, loginSuccess, loginFail, loadUserFail, logoutSuccess, logoutFail, updateRequest, updateSuccess, updateFail } from "../slices/userSlice";
import { clearCart } from "../slices/cartSlice";
import { resetOrders } from "../slices/orderSlice";
const message = (error) => error.response?.data?.message || "Unable to connect. Please try again.";
export const login = (email, password) => async (dispatch) => {
  dispatch(loginRequest());
  try { const { data } = await api.post("/v1/users/login", { email, password }); dispatch(loginSuccess(data.data.user)); }
  catch (error) { dispatch(loginFail(message(error))); }
};
export const register = (userData) => async (dispatch) => {
  dispatch(loginRequest());
  try { const { data } = await api.post("/v1/users/signup", userData); dispatch(loginSuccess(data.data.user)); }
  catch (error) { dispatch(loginFail(message(error))); }
};
export const loadUser = () => async (dispatch) => {
  dispatch(loginRequest());
  try { const { data } = await api.get("/v1/users/me"); dispatch(loginSuccess(data.user)); }
  catch (error) { dispatch(loadUserFail(error.response?.status === 401 ? null : message(error))); }
};
export const updateProfile = (userData) => async (dispatch) => {
  dispatch(updateRequest());
  try {
    const payload = userData instanceof FormData ? Object.fromEntries(userData.entries()) : userData;
    const { data } = await api.put("/v1/users/me/update", payload);
    dispatch(loginSuccess(data.user));
    dispatch(updateSuccess(true));
  } catch (error) { dispatch(updateFail(message(error))); }
};
export const logout = () => async (dispatch) => {
  try {
    await api.get("/v1/users/logout");
    dispatch(logoutSuccess()); dispatch(clearCart()); dispatch(resetOrders());
    return true;
  } catch (error) { dispatch(logoutFail(message(error))); return false; }
};
