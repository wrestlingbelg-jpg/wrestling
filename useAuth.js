import { useCallback, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

function initialsOf(name, email) {
  const source = (name || "").trim() || (email || "").split("@")[0] || "?";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters =
    parts.length >= 2 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

export function useAuth() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !user) {
      setRole("");
      return;
    }
    let active = true;
    supabase
      .from("account_profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setRole(data?.role || "");
      });
    return () => {
      active = false;
    };
  }, [user]);

  const metaRole = String(user?.app_metadata?.role || "").toLowerCase();
  const effectiveRole = ["admin", "coach"].includes(metaRole)
    ? metaRole
    : String(role).toLowerCase();
  const displayName =
    (user?.user_metadata?.full_name || "").trim() || (user?.email || "").split("@")[0] || "";

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  return {
    user,
    loading,
    role: effectiveRole,
    isStaff: ["admin", "coach"].includes(effectiveRole),
    displayName,
    initials: initialsOf(user?.user_metadata?.full_name, user?.email),
    signOut,
  };
}
