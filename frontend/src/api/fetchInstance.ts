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

// Consumes a `text/event-stream` response that uses `: keep-alive` comment lines to
// hold the connection open during long server-side work, then a single trailing
// `data: <json>` event carrying the real payload. Resolves with that payload.
export const fetchSSE = async <T>(url: string, method = 'POST', body?: any): Promise<T> => {
  const userToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const adminToken = localStorage.getItem('admin_token');
  const token = userToken || adminToken;
  const isAdminRequest = !userToken && adminToken;

  const res = await fetch(`${API_BASE_URL}${url}`, {
    method: method.toUpperCase(),
    body: body ? JSON.stringify(body) : undefined,
    mode: "cors",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (res.status === 401 || res.status === 403) {
    if (!isAdminRequest) {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      window.location.href = ROUTES.LOGIN;
    }
    return Promise.reject(res.status === 401 ? "Unauthorized" : "Account deactivated");
  }

  if (!res.ok || !res.body) {
    throw { status: res.status, body: await res.json().catch(() => ({})) };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex: number;
    while ((sepIndex = buffer.indexOf("\n\n")) !== -1) {
      const rawEvent = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);

      if (rawEvent.startsWith(":")) continue; // keep-alive comment, ignore

      const dataLine = rawEvent.split("\n").find((line) => line.startsWith("data:"));
      if (dataLine) {
        return JSON.parse(dataLine.slice(5).trim()) as T;
      }
    }
  }

  throw new Error("Stream ended without a result");
};
