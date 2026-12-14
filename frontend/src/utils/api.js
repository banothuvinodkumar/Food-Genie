//centeralized API setup

import axios from "axios";
import qs from "qs";
const apiOrigin = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const api = axios.create({
  baseURL: `${apiOrigin}/api`,
  withCredentials: true,
  timeout: 15000,
  paramsSerializer: (params) => qs.stringify(params, { arrayFormat: "repeat" }),
});

export default api;
