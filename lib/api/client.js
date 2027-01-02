const API_BASE_URL = (() => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    return "http://localhost:8080/api";
  }
  return url.endsWith("/api") ? url : `${url}/api`;
})();

// Access token lives in memory only (never localStorage / JS-readable cookie).
let accessToken = null;
let refreshPromise = null;

class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = "ApiError";
  }
}

function getAuthToken() {
  return accessToken;
}

function setAccessToken(token) {
  accessToken = token || null;
  if (typeof document !== "undefined") {
    if (token) {
      // Non-secret hint cookie used only by proxy.js for route guarding.
      document.cookie = "session_hint=1; path=/; max-age=604800; SameSite=Lax";
    } else {
      document.cookie = "session_hint=; path=/; max-age=0; SameSite=Lax";
    }
  }
}

function clearAccessToken() {
  setAccessToken(null);
}

async function refreshAccessToken() {
  if (typeof window === "undefined") return null;
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      if (!response.ok) {
        clearAccessToken();
        return null;
      }
      const data = await response.json().catch(() => null);
      if (!data?.token) {
        clearAccessToken();
        return null;
      }
      setAccessToken(data.token);
      return data.token;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

function redirectToLogin() {
  clearAccessToken();
  if (typeof window === "undefined") return;
  const currentPath = window.location.pathname;
  if (currentPath !== "/login" && currentPath !== "/register" && !currentPath.startsWith("/editor/demo") && !currentPath.startsWith("/editor/local-")) {
    window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
  }
}

async function request(endpoint, options = {}) {
  // `skipAuthRedirect` dipakai endpoint yang memang bisa mengembalikan 401
  // sebagai kesalahan data (mis. kata sandi saat ini salah), bukan sesi habis.
  const { params, skipAuthRedirect = false, _retried = false, ...fetchOptions } = options;
  let url = `${API_BASE_URL}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }
  const token = accessToken;
  const headers = {
    "Content-Type": "application/json",
    ...fetchOptions.headers
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: "include"
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const isAuthAttempt = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"].some((path) =>
      endpoint.startsWith(path)
    );
    if (response.status === 401 && !skipAuthRedirect && !isAuthAttempt && !_retried) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request(endpoint, { ...options, _retried: true });
      }
      redirectToLogin();
    }
    throw new ApiError(
      response.status,
      errorData?.message || `Request failed: ${response.statusText}`,
      errorData
    );
  }
  if (response.status === 204) return void 0;
  return response.json();
}

const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: "GET" }),
  post: (endpoint, body, options) => request(endpoint, { ...options, method: "POST", body: JSON.stringify(body) }),
  put: (endpoint, body, options) => request(endpoint, { ...options, method: "PUT", body: JSON.stringify(body) }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: "DELETE" })
};

export {
  API_BASE_URL,
  ApiError,
  api,
  getAuthToken,
  setAccessToken,
  clearAccessToken,
  refreshAccessToken
};
