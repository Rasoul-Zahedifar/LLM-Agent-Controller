// frontend/src/api/fetchInstance.ts

import { API_BASE_URL, STORAGE_KEYS, ROUTES } from '../constants/constants';

export default async <T>(
  url: string,
  method = 'GET',
  body?: any,
  headers = {}
): Promise<T> => {
  const controller = new AbortController();

  const isFormData = body instanceof FormData;

  const token = localStorage.getItem(STORAGE_KEYS.TOKEN)
  
  try {
    const res = await fetch(`${API_BASE_URL}${url}`, {
      method: method.toUpperCase(),
      signal: controller.signal,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
      mode: "cors",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
    });

    if (res.status === 401) {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      window.location.href = ROUTES.LOGIN;
      return Promise.reject("Unauthorized");
    }

    if (!res.ok) {
      const error = await res.json();
      throw error;
    }

    return await res.json();
  } catch (err) {
    throw err;
  } finally {
    controller.abort();
  }
};
