import axios from "axios";

const api = axios.create({
  // In development, use Vite's same-origin proxy so the browser never needs
  // to resolve a backend `localhost` address itself.
  baseURL: import.meta.env.DEV ? '' : import.meta.env.VITE_SERVER_URL,
  timeout: 15000,
  withCredentials: true, // Include cookies in requests
});

export default api; 
