import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL, // Use the environment variable for the server URL
  withCredentials: true, // Include cookies in requests
});

export default api; 