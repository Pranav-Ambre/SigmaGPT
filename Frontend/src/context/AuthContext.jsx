import { createContext, useContext, useEffect, useState, useRef } from "react";

import { apiFetch, getApiErrorMessage } from "../utils/api.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const authCheckPromise = useRef(null);

  // Check whether the user is already authenticated
  const checkAuth = async () => {
    if (authCheckPromise.current) {
      return authCheckPromise.current;
    }

    authCheckPromise.current = (async () => {
      try {
        const response = await apiFetch("/api/auth/me", {
          method: "GET",
        });

        if (!response.ok) {
          setUser(null);
          return;
        }

        const data = await response.json();
        setUser(data.user);
      } catch (error) {
        console.error("Authentication check failed:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();

    try {
      await authCheckPromise.current;
    } finally {
      authCheckPromise.current = null;
    }
  };

  // Check authentication when application loads
  useEffect(() => {
    checkAuth();
  }, []);

  // Login
  const login = async (email, password) => {
    const response = await apiFetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(await getApiErrorMessage(response, "Login failed"));
    }

    setUser(data.user);
    return data;
  };

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, []);

  // Register
  const register = async (name, email, password) => {
    const response = await apiFetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(await getApiErrorMessage(response, "Login failed"));
    }

    return data;
  };

  // Logout
  const logout = async () => {
    try {
      const response = await apiFetch("/api/auth/logout", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response, "Login failed"));
      }

      setUser(null);

      return data;
    } catch (error) {
      console.error("Logout failed:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
