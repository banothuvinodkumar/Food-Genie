import { createSlice } from "@reduxjs/toolkit";
const initialState = { cartItems: [], restaurant: null, loading: false, error: null };
const cartSlice = createSlice({
  name: "cart", initialState,
  reducers: {
    cartRequest: (state) => { state.loading = true; state.error = null; },
    cartSuccess: (state, action) => {
      state.loading = false;
      state.error = null;
      state.cartItems = (action.payload?.items || []).filter((item) => item.foodItem);
      state.restaurant = action.payload?.restaurant || null;
    },
    cartFail: (state, action) => { state.loading = false; state.error = action.payload; },
    clearCart: () => initialState,
    clearErrors: (state) => { state.error = null; },
  },
});
export const { cartRequest, cartSuccess, cartFail, clearCart, clearErrors } = cartSlice.actions;
export default cartSlice.reducer;
