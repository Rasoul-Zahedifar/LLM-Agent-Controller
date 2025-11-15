const API_BASE_URL: string = 'http://127.0.0.1:8000';

export default async <T>(
  url: string,
  method = 'GET',
  body?: any,
  headers = {}
): Promise<T> => {
  const controller = new AbortController();
  const token = localStorage.getItem("token");

  const isFormData = body instanceof FormData;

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
      localStorage.removeItem("token");
      window.location.href = "/login";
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
