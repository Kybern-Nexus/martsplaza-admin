import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ApiError,
  authApi,
  resetCsrf,
  supportAccessApi,
  type SupportAccessStatus,
} from "../api/client";
import {
  accessLabel,
  allowedSections as sectionsFor,
} from "../utils/permissions";
import type { AdminSection } from "../types/admin";

const ALL_SECTIONS: AdminSection[] = [
  "overview",
  "buyers",
  "merchants",
  "orders",
  "disputes",
  "finance",
  "catalog",
  "marts",
  "team",
];

function sectionFromPath(pathname: string): AdminSection | null {
  const seg = pathname.replace(/^\/+/, "").split("/")[0] as AdminSection;
  return ALL_SECTIONS.includes(seg) ? seg : null;
}

function useStaffSession() {
  const location = useLocation();
  const navigate = useNavigate();
  const [access, setAccess] = useState<SupportAccessStatus | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("martsplaza-admin-theme") === "dark"
      ? "dark"
      : "light",
  );
  const [globalSearch, setGlobalSearch] = useState("");
  const epoch = useRef(0);
  const refreshAccess = useCallback(async () => {
    const started = epoch.current;
    try {
      const result = await supportAccessApi.status();
      if (started === epoch.current) {
        setAccess(result);
        setSessionError("");
      }
      return result;
    } catch (e) {
      if (started === epoch.current) {
        setAccess(null);
        if (!(e instanceof ApiError && [401, 403].includes(e.status)))
          setSessionError(
            e instanceof Error ? e.message : "Session verification failed.",
          );
      }
      throw e;
    } finally {
      if (started === epoch.current) setInitializing(false);
    }
  }, []);
  useEffect(() => {
    // Retire prototype records; identity, passwords and operating data never persist here.
    localStorage.removeItem("martsplaza-admin-state-v2");
    sessionStorage.removeItem("martsplaza-admin-session-id-v2");
    const expire = () => {
      epoch.current++;
      setAccess(null);
      setInitializing(false);
      setGlobalSearch("");
    };
    const focus = () => {
      void refreshAccess().catch(() => {});
    };
    window.addEventListener("admin-session-expired", expire);
    window.addEventListener("focus", focus);
    void refreshAccess().catch(() => {});
    const timer = window.setInterval(focus, 60_000);
    return () => {
      window.removeEventListener("admin-session-expired", expire);
      window.removeEventListener("focus", focus);
      clearInterval(timer);
    };
  }, [refreshAccess]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("martsplaza-admin-theme", theme);
  }, [theme]);
  const allowedSections = sectionsFor(access?.permissions ?? []);
  const mfaValid = Boolean(
    access?.mfa_verified &&
    access.state === "active" &&
    access.mfa_expires_at &&
    new Date(access.mfa_expires_at).getTime() > Date.now(),
  );
  useEffect(() => {
    if (!access?.mfa_expires_at || !access.mfa_verified) return;
    const delay = new Date(access.mfa_expires_at).getTime() - Date.now();
    const timer = setTimeout(
      () =>
        setAccess((current) =>
          current ? { ...current, mfa_verified: false } : null,
        ),
      Math.max(0, delay),
    );
    return () => clearTimeout(timer);
  }, [access?.mfa_expires_at, access?.mfa_verified]);
  const currentAdmin =
    mfaValid && access ? { id: access.user_id, name: access.staff_name } : null;
  const routeSection = sectionFromPath(location.pathname);
  const activeSection =
    routeSection && allowedSections.includes(routeSection)
      ? routeSection
      : allowedSections[0];
  return {
    access,
    initializing,
    sessionError,
    currentAdmin,
    allowedSections,
    activeSection,
    setActiveSection: (s: AdminSection) => {
      if (allowedSections.includes(s)) {
        navigate(`/${s}`);
        setGlobalSearch("");
      }
    },
    activeRole: accessLabel(access?.permissions ?? []),
    actorName: access?.staff_name ?? "Staff",
    hasPermission: (...permissions: string[]) =>
      permissions.some((p) => access?.permissions.includes(p)),
    theme,
    toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    globalSearch,
    setGlobalSearch,
    refreshAccess,
    signIn: async (email: string, password: string) => {
      epoch.current++;
      await authApi.login(email, password);
      resetCsrf();
      return refreshAccess();
    },
    verifyMfa: async (code: string) => {
      await supportAccessApi.verifyMfa(code);
      return refreshAccess();
    },
    signOut: async () => {
      try {
        await authApi.logout();
        epoch.current++;
        resetCsrf();
        setAccess(null);
        setGlobalSearch("");
        setSessionError("");
      } catch (e) {
        setSessionError(
          e instanceof Error
            ? e.message
            : "Sign-out failed. Your session is still active.",
        );
      }
    },
    toasts: [] as { id: string; tone: string; text: string }[],
    dismissToast: (_id: string) => {},
  };
}
const AdminContext = createContext<ReturnType<typeof useStaffSession> | null>(
  null,
);
export function AdminProvider({ children }: { children: ReactNode }) {
  const state = useStaffSession();
  return (
    <AdminContext.Provider value={state}>{children}</AdminContext.Provider>
  );
}
export function useAdmin() {
  const state = useContext(AdminContext);
  if (!state) throw Error("AdminProvider required");
  return state;
}
