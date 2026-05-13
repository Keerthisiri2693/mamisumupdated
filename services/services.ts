import axios from "axios";

const API = axios.create({
  baseURL: "https://api.mamisum.com",
  headers: {
    "Content-Type": "application/json",
  },
});

export const loginUser = (data: {
  email: string;
  password: string;
  role: string;
}) => {
  return API.post("/api/User/login", data);
};
