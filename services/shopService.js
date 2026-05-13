import axios from "axios";

const API_BASE = "https://api.mamisum.com";

export const getShopsByCity = async (city) => {
  const response = await axios.get(
    `${API_BASE}/api/ShopProfile/by-city`,
    {
      params: { city },
      headers: {
        accept: "*/*",
      },
    }
  );

  return response.data; // ✅ ARRAY
};
