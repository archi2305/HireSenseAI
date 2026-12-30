import React, { createContext, useState, useEffect, useContext } from "react";
import api, { API_BASE_URL } from "../services/api";
import { toast } from "react-hot-toast";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        localStorage.setItem("isAuthenticated", "true");
        setLoading(false);
        return;
      } catch (parseError) {
        console.error("Failed to parse stored user", parseError);
        localStorage.removeItem("user");
      }
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get("/auth/me");
      setUser(response.data);
      localStorage.setItem("isAuthenticated", "true");
    } catch (error) {
      console.error("Auth verification failed", error);
      localStorage.removeItem("token");
      localStorage.removeItem("isAuthenticated");
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await api.post("/auth/login", { email, password });
      const { access_token } = response.data;
      localStorage.removeItem("user");
      sessionStorage.removeItem("user");
      localStorage.setItem("token", access_token);
      localStorage.setItem("isAuthenticated", "true");
      await checkUser();
      toast.success("Signed in successfully.");
      return true;
    } catch (error) {
      toast.error(error?.userMessage || error.response?.data?.detail || "Invalid email or password.");
      return false;
    }
  };

  const loginWithToken = async (token) => {
    localStorage.removeItem("user");
    sessionStorage.removeItem("user");
    localStorage.setItem("token", token);
    localStorage.setItem("isAuthenticated", "true");
    await checkUser();
    toast.success("Signed in successfully.");
    return true;
  };

  const signup = async (fullname, email, password) => {
    try {
      await api.post("/auth/signup", { fullname, email, password });
      toast.success("Account created. You can now sign in.");
      return true;
    } catch (error) {
      toast.error(error?.userMessage || error.response?.data?.detail || "Unable to create account.");
      return false;
    }
  };

  const refreshUser = async () => {
    await checkUser();
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("user");
    sessionStorage.removeItem("user");
    setUser(null);
    toast.success("Signed out.");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, loginWithToken, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
