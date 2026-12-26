const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

let csrfToken = null;
let csrfPromise = null;
let refreshPromise = null;

export const getApiErrorMessage = async (
  response,
  fallback = "Something went wrong. Please try again.",
) => {
  try {
    const data = await response.json();
    return data.message || fallback;
  } catch {
    return fallback;
  }
};

// Get CSRF token from backend
export const getCsrfToken = async () => {
  if (csrfToken) return csrfToken;

  if (!csrfPromise) {
    csrfPromise = fetch(`${API_URL}/api/auth/csrf-token`, {
      method: "GET",
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to obtain CSRF token");
        }

        const data = await response.json();
        csrfToken = data.csrfToken;

        return csrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
};

// Refresh access token
export const refreshAccessToken = async () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const token = await getCsrfToken();

      return fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-CSRF-Token": token,
        },
      });
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

// Main API helper

export const apiFetch = async (endpoint, options = {}) => {
  const method = (options.method || "GET").toUpperCase();

  const requestOptions = {
    ...options,
    credentials: "include",
    headers: {
      ...options.headers,
    },
  };

  const unsafeMethods = ["POST", "PUT", "PATCH", "DELETE"];

  if (unsafeMethods.includes(method)) {
    const token = await getCsrfToken();
    requestOptions.headers["X-CSRF-Token"] = token;
  }

  // Send the original request
  let response = await fetch(`${API_URL}${endpoint}`, requestOptions);

  // Authentication endpoints that must not trigger automatic refresh
  const excludedEndpoints = [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/logout",
    "/api/auth/refresh",
    "/api/auth/csrf-token",
  ];

  const shouldRefresh =
    response.status === 401 && !excludedEndpoints.includes(endpoint);

  if (!shouldRefresh) {
    return response;
  }

  // Attempt to refresh the access token
  const refreshResponse = await refreshAccessToken();

  if (!refreshResponse.ok) {
    // Refresh token is invalid or expired.
    window.dispatchEvent(new CustomEvent("auth:session-expired"));

    return response;
  }

  // Retry the original request once
  response = await fetch(`${API_URL}${endpoint}`, requestOptions);

  return response;
};
