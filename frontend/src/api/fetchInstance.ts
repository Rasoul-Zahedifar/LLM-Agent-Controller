// frontend/src/api/fetchInstance.ts

import { API_BASE_URL } from '../constants/api.constants';
import { ROUTES } from '../constants/routes.constants';
import { STORAGE_KEYS } from '../constants/storage.constants';

export default async <T>(
  url: string,
  method = 'GET',
  body?: any,
  headers = {}
): Promise<T> => {
  const controller = new AbortController();

  const isFormData = body instanceof FormData;

  // Check if admin token exists and use it if user token doesn't exist
  const userToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const adminToken = localStorage.getItem('admin_token');
  const token = userToken || adminToken;
  
  // Don't redirect to login if using admin token
  const isAdminRequest = !userToken && adminToken;
  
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
      if (!isAdminRequest) {
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
        window.location.href = ROUTES.LOGIN;
      }
      return Promise.reject("Unauthorized");
    }

    if (res.status === 403) {
      if (!isAdminRequest) {
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
        window.location.href = ROUTES.LOGIN;
      }
      return Promise.reject("Account deactivated");
    }

    if (!res.ok) {
      throw {
        status: res.status,
        body: await res.json(),
      };
    }

    return await res.json();
  } catch (err) {
    throw err;
  } finally {
    controller.abort();
  }
};
