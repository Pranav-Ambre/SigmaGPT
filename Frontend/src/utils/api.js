const API_URL = import.meta.env.VITE_API_URL || "";

let csrfToken = null;
let csrfPromise = null;
let refreshPromise = null;

// Redirect to the same custom error page
const redirectToError = () => {
  if (window.location.pathname !== "/error") {
    window.location.replace("/error");
  }
};

// Detect network errors
const handleNetworkError = () => {
  redirectToError();
};

// Detect backend and AI service errors
const handleApiError = async (response) => {
  let data = {};

  try {
    data = await response.clone().json();
  } catch {
    // Response may not contain JSON.
  }

  // Gemini API quota exceeded
  if (response.status === 429 && data.code === "AI_LIMIT_REACHED") {
    redirectToError();
    return;
  }

  // Backend/server errors
  if ([500, 502, 503, 504].includes(response.status)) {
    redirectToError();
  }
};

// Get API error message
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

// Get CSRF token
export const getCsrfToken = async () => {
  if (csrfToken) return csrfToken;

  if (!csrfPromise) {
    csrfPromise = fetch(`${API_URL}/api/auth/csrf-token`, {
      method: "GET",
      credentials: "include",
    })
      .then(async (response) => {
        await handleApiError(response);

        if (!response.ok) {
          throw new Error("Unable to obtain CSRF token");
        }

        const data = await response.json();
        csrfToken = data.csrfToken;

        return csrfToken;
      })
      .catch((error) => {
        if (error instanceof TypeError) {
          handleNetworkError();
        }

        throw error;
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

      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-CSRF-Token": token,
        },
      });

      await handleApiError(response);

      return response;
    })()
      .catch((error) => {
        if (error instanceof TypeError) {
          handleNetworkError();
        }

        throw error;
      })
      .finally(() => {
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

  // Attach CSRF token to unsafe requests
  if (unsafeMethods.includes(method)) {
    const token = await getCsrfToken();

    requestOptions.headers["X-CSRF-Token"] = token;
  }

  const excludedEndpoints = [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/logout",
    "/api/auth/refresh",
    "/api/auth/csrf-token",
  ];

  let response;

  // Send original request
  try {
    response = await fetch(`${API_URL}${endpoint}`, requestOptions);
  } catch (error) {
    if (error instanceof TypeError) {
      handleNetworkError();
    }

    throw error;
  }

  // Handle authentication separately
  const shouldRefresh =
    response.status === 401 && !excludedEndpoints.includes(endpoint);

  if (shouldRefresh) {
    const refreshResponse = await refreshAccessToken();

    if (!refreshResponse.ok) {
      window.dispatchEvent(new CustomEvent("auth:session-expired"));

      return response;
    }

    // Retry original request once
    try {
      response = await fetch(`${API_URL}${endpoint}`, requestOptions);
    } catch (error) {
      if (error instanceof TypeError) {
        handleNetworkError();
      }

      throw error;
    }
  }

  // Centralized error handling
  await handleApiError(response);

  return response;
};
