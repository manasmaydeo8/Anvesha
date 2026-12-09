// src/context/AuthContext.jsx
import React, { createContext, useContext, useState, useEffect } from "react";
import { api, setToken, clearToken, getToken } from "../lib/api";
import {
  pb,
  isPocketBaseEnabled,
  normalizeUser,
  computeInitials,
} from "../lib/pb";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    isPocketBaseEnabled && pb.authStore.isValid
      ? normalizeUser(pb.authStore.record)
      : null,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isPocketBaseEnabled) {
      const unsubscribe = pb.authStore.onChange((_, record) => {
        setUser(pb.authStore.isValid ? normalizeUser(record) : null);
      });

      async function refreshPbSession() {
        if (!pb.authStore.isValid) {
          setUser(null);
          setLoading(false);
          return;
        }
        try {
          const authData = await pb.collection("users").authRefresh();
          setUser(normalizeUser(authData.record));
        } catch (err) {
          console.warn("PocketBase session expired or invalid:", err);
          pb.authStore.clear();
          setUser(null);
        } finally {
          setLoading(false);
        }
      }

      refreshPbSession();
      return () => unsubscribe();
    }

    async function loadLocalUser() {
      const token = getToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const u = await api("/api/auth/me");
        setUser(u);
      } catch (err) {
        console.warn("Session expired or invalid:", err);
        clearToken();
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadLocalUser();
  }, []);

  const signIn = async (email, password) => {
    if (isPocketBaseEnabled) {
      const authData = await pb
        .collection("users")
        .authWithPassword(email, password);
      const u = normalizeUser(authData.record);
      setUser(u);
      return u;
    }

    const res = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (name, email, password) => {
    if (isPocketBaseEnabled) {
      const initials = computeInitials(name);
      await pb.collection("users").create({
        name,
        email,
        emailVisibility: false,
        password,
        passwordConfirm: password,
        initials,
      });
      const authData = await pb
        .collection("users")
        .authWithPassword(email, password);
      const u = normalizeUser(authData.record);
      setUser(u);
      return u;
    }

    const res = await api("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const signInWithGithub = async () => {
    if (!isPocketBaseEnabled) {
      throw new Error(
        "GitHub OAuth requires VITE_POCKETBASE_URL to be configured.",
      );
    }

    // Call authWithOAuth2 before any await so browser popup stays inside user gesture
    const authData = await pb.collection("users").authWithOAuth2({
      provider: "github",
    });

    let record = authData.record;
    const resolvedName =
      record.name?.trim() ||
      authData.meta?.name?.trim() ||
      authData.meta?.username?.trim() ||
      record.email?.split("@")[0] ||
      "Contributor";
    const resolvedInitials =
      record.initials?.trim() || computeInitials(resolvedName);

    if (
      record.name?.trim() !== resolvedName ||
      record.initials?.trim() !== resolvedInitials
    ) {
      try {
        record = await pb.collection("users").update(record.id, {
          name: resolvedName,
          initials: resolvedInitials,
        });
      } catch (updateErr) {
        console.warn("Could not backfill OAuth user profile fields:", updateErr);
      }
    }

    const u = normalizeUser(record);
    setUser(u);
    return u;
  };

  const signOut = () => {
    if (isPocketBaseEnabled) {
      pb.authStore.clear();
      setUser(null);
      return;
    }
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        register,
        signInWithGithub,
        isOAuthAvailable: isPocketBaseEnabled,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
