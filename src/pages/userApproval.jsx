"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDialog } from "../components/AppDialog";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  Smartphone,
  Sun,
  Moon,
  User,
  X,
} from "lucide-react";

import { supabase } from "../createClient";

/* ══════════════════════════════════════════════════════════════════
   THEME
   ══════════════════════════════════════════════════════════════════ */

const GRADIENT_CLASS =
  "bg-gradient-to-r from-blue-600 via-blue-600 to-purple-600";

/* ══════════════════════════════════════════════════════════════════
   CONFIG
   ══════════════════════════════════════════════════════════════════ */

const LS_THEME = "mdrrmo_theme";
const LS_PREFS = "mdrrmo_settings";

const PASSWORD_SALT = "hackerai-salt-2024";

const DEFAULTS = {
  dark_mode: false,
  weather_alerts: true,
  local_advisories: true,
  drill_reminders: false,
  location_access: true,
  public_name: false,
};

const DB_COLUMNS = [
  "dark_mode",
  "weather_alerts",
  "local_advisories",
  "drill_reminders",
  "location_access",
];

/* ══════════════════════════════════════════════════════════════════
   PASSWORD HELPERS
   ══════════════════════════════════════════════════════════════════ */

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${password}${PASSWORD_SALT}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hashPasswordWithoutSalt(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/* ══════════════════════════════════════════════════════════════════
   STORAGE HELPERS
   ══════════════════════════════════════════════════════════════════ */

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const readLocalSession = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const readLocalPrefs = () => {
  const stored = readJson(LS_PREFS, {});
  const merged = { ...DEFAULTS, ...stored };

  if (stored.dark_mode === undefined) {
    try {
      merged.dark_mode = localStorage.getItem(LS_THEME) === "dark";
    } catch {
      merged.dark_mode = false;
    }
  }

  return merged;
};

const writeLocalPrefs = (prefs) => {
  try {
    localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
    localStorage.setItem(LS_THEME, prefs.dark_mode ? "dark" : "light");
  } catch {
    // In-memory state still works.
  }
};

const rowToPrefs = (row) => {
  const output = {};
  for (const column of DB_COLUMNS) {
    if (typeof row[column] === "boolean") {
      output[column] = row[column];
    }
  }
  return output;
};

const prefsToRow = (userId, prefs) => {
  const row = {
    user_id: userId,
    updated_at: new Date().toISOString(),
  };
  for (const column of DB_COLUMNS) {
    row[column] = Boolean(prefs[column]);
  }
  return row;
};

const saveUserSettings = async (userId, prefs) => {
  const { error } = await supabase
    .from("user_settings")
    .upsert(prefsToRow(userId, prefs), {
      onConflict: "user_id",
    });

  if (error) throw error;
};

/* ══════════════════════════════════════════════════════════════════
   IDENTITY
   ══════════════════════════════════════════════════════════════════ */

const cleanText = (value) => String(value ?? "").trim();

const loadIdentity = async () => {
  const storedStaff = readLocalSession("currentStaff");

  if (storedStaff) {
    try {
      const ids = new Set();
      const addId = (value) => {
        if (value !== null && value !== undefined && value !== "") {
          ids.add(String(value));
        }
      };

      const workId = storedStaff.user_id || storedStaff.id || "";
      let displayName =
        storedStaff.full_name || storedStaff.username || workId || "Staff Member";
      let email = storedStaff.email || "";
      let mobile = storedStaff.mobile_number || "";
      let role = storedStaff.role || "staff";
      let department = storedStaff.department || "";
      let source = storedStaff.source || "staff_users";

      addId(storedStaff.id);
      addId(storedStaff.user_id);
      addId(storedStaff.email);

      if (source === "admin_users") {
        const { data: adminRow } = await supabase
          .from("admin_users")
          .select("id, custom_id, user_id, username, full_name, email, role")
          .or(`custom_id.eq.${workId},username.eq.${workId}`)
          .limit(1)
          .maybeSingle();

        if (adminRow) {
          displayName = adminRow.full_name || displayName;
          email = adminRow.email || email;
          role = adminRow.role || "admin";
          addId(adminRow.id);
          addId(adminRow.custom_id);
          addId(adminRow.user_id);
          addId(adminRow.username);
        }
      } else {
        const { data: staffRow } = await supabase
          .from("staff_users")
          .select(
            "id, user_id, username, full_name, email, mobile_number, role, department, is_active"
          )
          .eq("user_id", workId)
          .maybeSingle();

        if (staffRow) {
          displayName = staffRow.full_name || displayName;
          email = staffRow.email || email;
          mobile = staffRow.mobile_number || mobile;
          role = staffRow.role || role;
          department = staffRow.department || department;
          addId(staffRow.id);
          addId(staffRow.username);
        }
      }

      return {
        accountType: "staff",
        role,
        source,
        displayName,
        email: email || "—",
        mobile,
        workId,
        department,
        ids: Array.from(ids),
        isActive: storedStaff.is_active !== false,
      };
    } catch {
      // Continue to the resident session.
    }
  }

  const storedUser = readLocalSession("currentUser");

  if (storedUser) {
    try {
      const ids = new Set();
      const addId = (value) => {
        if (value !== null && value !== undefined && value !== "") {
          ids.add(String(value));
        }
      };

      addId(storedUser.id);
      addId(storedUser.user_id);
      addId(storedUser.email);

      let displayName =
        storedUser.full_name ||
        [storedUser.first_name, storedUser.middle_name, storedUser.last_name]
          .filter(Boolean)
          .join(" ") ||
        storedUser.email ||
        "Resident";

      let email = storedUser.email || "";
      let mobile = storedUser.mobile_number || "";

      if (email) {
        const { data: profile } = await supabase
          .from("profiles")
          .select(
            "id, user_id, username, full_name, email, mobile_number, first_name, middle_name, last_name, role"
          )
          .eq("email", email)
          .maybeSingle();

        if (profile) {
          displayName =
            profile.full_name ||
            [profile.first_name, profile.middle_name, profile.last_name]
              .filter(Boolean)
              .join(" ") ||
            displayName;
          email = profile.email || email;
          mobile = profile.mobile_number || mobile;
          addId(profile.id);
          addId(profile.user_id);
          addId(profile.username);
        }
      }

      return {
        accountType: "user",
        role: storedUser.role || "user",
        source: "profiles",
        displayName,
        email: email || "—",
        mobile,
        workId: storedUser.username || "",
        department: "",
        ids: Array.from(ids),
        isActive: true,
      };
    } catch {
      // Fall through to guest.
    }
  }

  return {
    accountType: "guest",
    role: "guest",
    source: "guest",
    displayName: "Guest User",
    email: "Not signed in",
    mobile: "",
    workId: "",
    department: "",
    ids: [],
    isActive: false,
  };
};

/* ══════════════════════════════════════════════════════════════════
   REUSABLE UI
   ══════════════════════════════════════════════════════════════════ */

function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={[
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition duration-200",
        "focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-500/20",
        checked
          ? "border-blue-700 bg-blue-600 shadow-md shadow-blue-600/20"
          : "border-slate-300 bg-slate-200 shadow-sm dark:border-slate-600 dark:bg-slate-700",
        disabled
          ? "cursor-not-allowed opacity-60"
          : "cursor-pointer hover:brightness-105 active:scale-95",
      ].join(" ")}
    >
      <span
        className={[
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-6" : "translate-x-1",
        ].join(" ")}
      />
    </button>
  );
}

function SettingsSection({ icon: Icon, title, description, children, tone = "blue" }) {
  const toneClasses = {
    blue: {
      icon: "bg-blue-50 text-blue-600 ring-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-900",
      line: "bg-blue-500",
    },
    purple: {
      icon: "bg-purple-50 text-purple-600 ring-purple-100 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-900",
      line: "bg-purple-500",
    },
    green: {
      icon: "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900",
      line: "bg-emerald-500",
    },
    amber: {
      icon: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900",
      line: "bg-amber-500",
    },
    red: {
      icon: "bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-900",
      line: "bg-rose-500",
    },
  };

  const selectedTone = toneClasses[tone];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className={`h-1 ${selectedTone.line}`} aria-hidden="true" />
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${selectedTone.icon}`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-800 dark:text-white">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

function SettingRow({ icon: Icon, title, description, children, danger = false }) {
  return (
    <div
      className={[
        "flex flex-col gap-3 border-b py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between",
        danger
          ? "border-rose-100 dark:border-rose-900/50"
          : "border-slate-100 dark:border-slate-800",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div
          className={[
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            danger
              ? "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"
              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
          ].join(" ")}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p
            className={[
              "text-sm font-bold",
              danger
                ? "text-rose-800 dark:text-rose-200"
                : "text-slate-800 dark:text-slate-100",
            ].join(" ")}
          >
            {title}
          </p>
          {description && (
            <p
              className={[
                "mt-1 text-xs leading-5",
                danger
                  ? "text-rose-600/80 dark:text-rose-300/70"
                  : "text-slate-500 dark:text-slate-400",
              ].join(" ")}
            >
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="shrink-0 sm:pl-4">{children}</div>
    </div>
  );
}

function ActionButton({ children, onClick, disabled = false, danger = false, external = false, href }) {
  const classes = [
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-black transition",
    "focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-500/15",
    "disabled:cursor-not-allowed disabled:opacity-50",
    danger
      ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
      : "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40",
  ].join(" ");

  if (href) {
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className={classes}
      >
        {children}
        <ChevronRight className="h-4 w-4" />
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={classes}>
      {children}
      <ChevronRight className="h-4 w-4" />
    </button>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════ */

export default function Settings() {
  const navigate = useNavigate();
  const { showAlert, showConfirm } = useDialog();

  const [prefs, setPrefs] = useState(readLocalPrefs);
  const [account, setAccount] = useState(null);
  const [authUid, setAuthUid] = useState(null);
  const [syncError, setSyncError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");

  const toastTimerRef = useRef(null);
  const saveTimerRef = useRef(null);
  const authUidRef = useRef(null);
  authUidRef.current = authUid;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  /* ------------------------------------------------------------
     TOAST
  ------------------------------------------------------------ */
  const notify = useCallback((type, title, detail = "") => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ type, title, detail });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  /* ------------------------------------------------------------
     APPLY DARK MODE
  ------------------------------------------------------------ */
  useEffect(() => {
    document.documentElement.classList.toggle("dark", Boolean(prefs.dark_mode));
    document.documentElement.dataset.theme = prefs.dark_mode ? "dark" : "light";
  }, [prefs.dark_mode]);

  /* ------------------------------------------------------------
     INITIAL LOAD
  ------------------------------------------------------------ */
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setPrefs(readLocalPrefs());
      setLoading(true);
      setSyncError("");

      try {
        const localPrefs = readLocalPrefs();
        const who = await loadIdentity();

        if (cancelled) return;
        setAccount(who);

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (!cancelled) setLoading(false);
          return;
        }

        if (!cancelled) setAuthUid(user.id);

        const { data, error } = await supabase
          .from("user_settings")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          setSyncError(error.message || "Cloud settings sync is unavailable.");
        } else if (data) {
          const next = { ...localPrefs, ...rowToPrefs(data) };
          setPrefs(next);
          writeLocalPrefs(next);
        } else {
          await saveUserSettings(user.id, localPrefs).catch((saveError) => {
            console.warn("Settings seed failed:", saveError);
            setSyncError(
              "Your settings are saved on this device, but cloud sync is currently unavailable."
            );
          });
        }
      } catch (initializationError) {
        console.error("Settings initialization failed:", initializationError);
        if (!cancelled) {
          setSyncError(
            initializationError?.message ||
              "Some account settings could not be loaded."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ------------------------------------------------------------
     SAVE A PREFERENCE
  ------------------------------------------------------------ */
  const commit = useCallback(
    (updater, { title = "Settings saved", detail = "Your preference has been updated." } = {}) => {
      const previous = prefsRef.current;
      const next =
        typeof updater === "function" ? updater(previous) : { ...previous, ...updater };

      prefsRef.current = next;
      setPrefs(next);
      writeLocalPrefs(next);

      setSaving(true);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => setSaving(false), 350);

      if (authUidRef.current) {
        void saveUserSettings(authUidRef.current, next).catch((saveError) => {
          console.warn("Settings database save failed:", saveError);
          notify(
            "error",
            "Saved on this device",
            "Cloud sync failed. Your preference will be retried the next time settings are changed."
          );
        });
      }

      notify("success", title, detail);
    },
    [notify]
  );

  /* ------------------------------------------------------------
     LOCATION PERMISSION
  ------------------------------------------------------------ */
  const handleLocationToggle = useCallback(
    async (enabled) => {
      if (enabled) {
        if (!navigator.geolocation) {
          notify("error", "Location unavailable", "This browser does not support the location API.");
          return;
        }

        const granted = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            () => resolve(true),
            () => resolve(false),
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
          );
        });

        if (!granted) {
          notify(
            "error",
            "Location permission denied",
            "Enable location access in your browser settings, then try again."
          );
          return;
        }
      }

      commit(
        (current) => ({ ...current, location_access: enabled }),
        {
          title: enabled ? "Location access enabled" : "Location access disabled",
          detail: enabled
            ? "GPS may be used when a service requires your location."
            : "GPS coordinates will not be attached to new reports.",
        }
      );
    },
    [commit, notify]
  );

  /* ------------------------------------------------------------
     SIGN OUT
  ------------------------------------------------------------ */
  const handleSignOut = useCallback(async () => {
    const confirmed = await showConfirm("Sign out of SafeResponse on this device?");
    if (!confirmed) return;

    setSaving(true);

    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // A manual account may not have a Supabase session.
    }

    try {
      localStorage.removeItem("currentUser");
      localStorage.removeItem("currentStaff");
    } catch {
      // Ignore storage failures.
    }

    navigate(account?.accountType === "staff" ? "/admin" : "/login", {
      replace: true,
    });
  }, [account, navigate, showConfirm]);

  /* ------------------------------------------------------------
     RESET PREFERENCES
  ------------------------------------------------------------ */
  const handleReset = useCallback(async () => {
    const confirmed = await showConfirm(
      "Reset every preference to its default value?\n\nThis does not delete your account, reports, or requests."
    );
    if (!confirmed) return;

    const next = { ...DEFAULTS };
    prefsRef.current = next;
    setPrefs(next);
    writeLocalPrefs(next);

    setSaving(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaving(false), 350);

    if (authUidRef.current) {
      void saveUserSettings(authUidRef.current, next).catch((resetError) => {
        console.warn("Settings reset sync failed:", resetError);
        notify(
          "error",
          "Preferences reset locally",
          "Cloud synchronization failed. Try resetting them again later."
        );
      });
    }

    notify("success", "Preferences reset", "All settings have returned to their defaults.");
  }, [notify, showConfirm]);

  /* ------------------------------------------------------------
     PASSWORD MODAL
  ------------------------------------------------------------ */
  const openPasswordModal = () => {
    if (account?.accountType === "guest") {
      notify("error", "Sign in required", "Sign in before changing your password.");
      return;
    }
    setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setPwError("");
    setShowPw(false);
    setShowPasswordModal(true);
  };

  const closePasswordModal = useCallback(() => {
    if (pwBusy) return;
    setShowPasswordModal(false);
    setPwError("");
  }, [pwBusy]);

  useEffect(() => {
    if (!showPasswordModal) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") closePasswordModal();
    };

    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [showPasswordModal, closePasswordModal]);

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (pwBusy) return;

    setPwError("");
    const { currentPassword, newPassword, confirmPassword } = pwForm;

    if (!currentPassword) {
      setPwError("Enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPwError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("The new passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPwError("New password must be different from your current password.");
      return;
    }

    setPwBusy(true);

    try {
      const currentSaltedHash = await hashPassword(currentPassword);
      const currentUnsaltedHash = await hashPasswordWithoutSalt(currentPassword);
      const newHash = await hashPassword(newPassword);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw new Error(error.message);

        if (account?.accountType === "user" && account.email && account.email !== "—") {
          const { error: mirrorError } = await supabase
            .from("pending_registrations")
            .update({ password: newHash, updated_at: new Date().toISOString() })
            .eq("email", account.email);

          if (mirrorError) console.warn("Legacy password mirror failed:", mirrorError);
        }
      } else if (account?.accountType === "staff" && account.workId) {
        if (account.role === "admin") {
          const { data: adminRow, error: readError } = await supabase
            .from("admin_users")
            .select("id, password")
            .or(`custom_id.eq.${account.workId},username.eq.${account.workId}`)
            .limit(1)
            .maybeSingle();

          if (readError) throw new Error(readError.message);
          if (!adminRow) throw new Error("Your administrator account could not be found.");

          const storedPassword = cleanText(adminRow.password);
          if (
            storedPassword !== currentSaltedHash &&
            storedPassword !== currentUnsaltedHash
          ) {
            throw new Error("Current password is incorrect.");
          }

          const { error: updateError } = await supabase
            .from("admin_users")
            .update({ password: newHash, updated_at: new Date().toISOString() })
            .eq("id", adminRow.id);

          if (updateError) throw new Error(updateError.message);
        } else {
          const { data: staffRow, error: readError } = await supabase
            .from("staff_users")
            .select("id, password")
            .eq("user_id", account.workId)
            .maybeSingle();

          if (readError) throw new Error(readError.message);
          if (!staffRow) throw new Error("Your staff account could not be found.");

          const storedPassword = cleanText(staffRow.password);
          if (
            storedPassword !== currentSaltedHash &&
            storedPassword !== currentUnsaltedHash
          ) {
            throw new Error("Current password is incorrect.");
          }

          const { error: updateError } = await supabase
            .from("staff_users")
            .update({ password: newHash })
            .eq("id", staffRow.id);

          if (updateError) throw new Error(updateError.message);
        }
      } else if (account?.accountType === "user" && account.email && account.email !== "—") {
        const { data: registration, error: readError } = await supabase
          .from("pending_registrations")
          .select("id, password")
          .eq("email", account.email)
          .maybeSingle();

        if (readError) throw new Error(readError.message);
        if (!registration) throw new Error("Your resident account could not be found.");

        const storedPassword = cleanText(registration.password);
        if (
          storedPassword !== currentSaltedHash &&
          storedPassword !== currentUnsaltedHash
        ) {
          throw new Error("Current password is incorrect.");
        }

        const { error: updateError } = await supabase
          .from("pending_registrations")
          .update({ password: newHash, updated_at: new Date().toISOString() })
          .eq("id", registration.id);

        if (updateError) throw new Error(updateError.message);
      } else {
        throw new Error("Sign in before changing your password.");
      }

      setShowPasswordModal(false);
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      notify("success", "Password updated", "Use your new password the next time you sign in.");
    } catch (passwordError) {
      setPwError(passwordError?.message || "Could not change your password.");
    } finally {
      setPwBusy(false);
    }
  };

  /* ------------------------------------------------------------
     EXPORT USER DATA
  ------------------------------------------------------------ */
  const handleExportData = useCallback(async () => {
    if (exporting) return;

    if (!account || account.accountType === "guest") {
      notify("error", "Sign in required", "Sign in before exporting your data.");
      return;
    }

    setExporting(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const identities = new Set(
        [...(account.ids || []), user?.id, account.workId]
          .filter(Boolean)
          .map(String)
      );

      if (identities.size === 0) {
        throw new Error("No signed-in identity was found.");
      }

      const myEmail = cleanText(account.email).toLowerCase();
      const myPhone = String(account.mobile || "").replace(/\D/g, "");
      const myName = cleanText(account.displayName).toLowerCase();

      const matchesIdentity = (row) => {
        const idFields = ["userId", "user_id", "user_id_from_auth", "staffId", "staff_id"];
        for (const field of idFields) {
          const value = row[field];
          if (value !== null && value !== undefined && value !== "" && identities.has(String(value))) {
            return true;
          }
        }

        if (myEmail) {
          const emailFields = ["email", "reporter_contact", "reporterContact", "contactNum", "contactDetails"];
          for (const field of emailFields) {
            if (cleanText(row[field]).toLowerCase() === myEmail) return true;
          }
        }

        if (myPhone.length >= 10) {
          const phoneFields = ["mobile_number", "reporter_contact", "reporterContact", "contactNum", "contactDetails"];
          for (const field of phoneFields) {
            const value = String(row[field] || "").replace(/\D/g, "");
            if (value.length >= 10 && value.slice(-10) === myPhone.slice(-10)) return true;
          }
        }

        if (myName) {
          const nameFields = ["requestedBy", "reporter_name", "fullName"];
          for (const field of nameFields) {
            if (cleanText(row[field]).toLowerCase() === myName) return true;
          }
        }

        return false;
      };

      const sources = [
        { key: "appointments", table: "appointments" },
        { key: "incident_reports", table: "reportIncident" },
        { key: "vehicle_requests", table: "borrow-vehicle" },
        { key: "checkups", table: "outPatientCheckUp" },
        { key: "hazard_reports", table: "hazard_reports" },
      ];

      const results = await Promise.all(
        sources.map((source) => supabase.from(source.table).select("*").limit(2000))
      );

      const sourceStatus = {};
      const bundle = {
        exported_at: new Date().toISOString(),
        system: "SafeResponse / E-MDRRMO Naic",
        account: {
          name: account.displayName,
          email: account.email,
          role: account.role,
          account_type: account.accountType,
        },
        note: "This export contains records linked to your current account.",
        source_status: sourceStatus,
      };

      results.forEach((result, index) => {
        const source = sources[index];
        sourceStatus[source.key] = {
          status: result.error ? "unavailable" : "loaded",
          message: result.error?.message || null,
        };

        const rows = result.data || [];
        const mine = rows
          .filter(matchesIdentity)
          .map((row) => {
            if (source.key !== "hazard_reports") return row;
            const { hazard_photos, ...rest } = row;
            return {
              ...rest,
              photo_count: Array.isArray(hazard_photos) ? hazard_photos.length : 0,
            };
          });

        bundle[source.key] = mine;
      });

      const total = Object.keys(sources).reduce(
        (sum, key) => sum + (Array.isArray(bundle[key]) ? bundle[key].length : 0),
        0
      );

      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);

      anchor.href = url;
      anchor.download = `mdrrmo-data-export-${today}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      notify(
        "success",
        "Data export prepared",
        total > 0
          ? `${total} linked record(s) were included in the JSON file.`
          : "The export was downloaded, but no linked records were returned."
      );
    } catch (exportError) {
      console.error("Data export failed:", exportError);
      notify(
        "error",
        "Data export failed",
        exportError?.message || "Could not build your data export."
      );
    } finally {
      setExporting(false);
    }
  }, [account, exporting, notify]);

  /* ------------------------------------------------------------
     DERIVED VALUES
  ------------------------------------------------------------ */
  const initials = useMemo(() => {
    return (
      account?.displayName ||
      account?.email ||
      "U"
    )
      .trim()
      .split(/\s+/)
      .map((word) => word.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";
  }, [account]);

  const roleLabel =
    account?.role === "admin"
      ? "Administrator"
      : account?.role === "staff"
        ? "Staff Member"
        : account?.role === "moderator"
          ? "Moderator"
          : account?.accountType === "guest"
            ? "Guest"
            : "Resident";

  const profilePath =
    account?.role === "admin"
      ? "/admin/profile"
      : account?.accountType === "staff"
        ? "/staff/profile"
        : "/profile";

  const manageProfilePath =
    account?.accountType === "user" ? "/edit-profile" : profilePath;

  const manageProfileLabel =
    account?.accountType === "user" ? "Edit Profile" : "View Profile";

  /* ------------------------------------------------------------
     LOADING
  ------------------------------------------------------------ */
  if (loading && !account) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="text-center">
          <div
            className={`${GRADIENT_CLASS} mx-auto flex h-16 w-16 items-center justify-center rounded-2xl shadow-xl`}
          >
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          </div>
          <h1 className="mt-5 text-lg font-black text-slate-800 dark:text-white">
            Loading your settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Checking your account and preferences...
          </p>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------
     RENDER
  ------------------------------------------------------------ */
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-slate-50 px-4 py-8 sm:px-6 sm:py-10 dark:bg-slate-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-32 -z-10 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-20 -z-10 h-96 w-96 rounded-full bg-purple-500/10 blur-3xl"
      />

      <div className="mx-auto max-w-5xl">
        {/* Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={[
              "fixed right-4 top-20 z-[2000] flex w-[calc(100%-2rem)] max-w-sm items-start gap-3 rounded-2xl px-4 py-4 text-white shadow-2xl",
              toast.type === "error"
                ? "bg-gradient-to-r from-red-600 to-rose-700"
                : GRADIENT_CLASS,
            ].join(" ")}
          >
            {toast.type === "error" ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black">{toast.title}</p>
              {toast.detail && (
                <p className="mt-1 text-xs leading-5 text-white/80">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Hero */}
        <section
          className={`${GRADIENT_CLASS} relative overflow-hidden rounded-[2rem] px-5 py-7 shadow-2xl shadow-blue-950/20 sm:px-8 sm:py-8`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-20 h-72 w-72 rounded-full bg-indigo-950/20 blur-3xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                <SettingsIcon className="h-8 w-8 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-blue-100">
                  SafeResponse Preferences
                </p>
                <div className="mt-1 flex items-center gap-3">
                  <h1 className="text-2xl font-black text-white sm:text-3xl lg:text-4xl">
                    Settings
                  </h1>
                  {saving && (
                    <Loader2 className="h-5 w-5 animate-spin text-blue-100" aria-label="Saving" />
                  )}
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-50/85">
                  Manage your profile, notifications, appearance, location access, and data privacy.
                </p>
              </div>
            </div>
          </div>

          {/* Account card */}
          <div className="relative mt-6 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 font-black text-white ring-1 ring-white/20">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-black text-white">
                {account?.displayName}
              </p>
              <p className="mt-0.5 truncate text-xs text-blue-50/80">
                {account?.email}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-white ring-1 ring-white/15">
              {roleLabel}
            </span>
          </div>
        </section>

        {/* Main content */}
        <section className="relative z-10 -mt-5 sm:-mt-6">
          <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
            <div className={`h-1.5 ${GRADIENT_CLASS}`} aria-hidden="true" />

            <div className="space-y-5 p-4 sm:p-6 lg:p-8">
              {syncError && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <p className="font-semibold leading-6">{syncError}</p>
                </div>
              )}

              {/* Profile */}
              <SettingsSection
                icon={User}
                title="Profile & Account"
                description="Review your identity and manage your profile information."
                tone="blue"
              >
                <SettingRow
                  icon={User}
                  title={manageProfileLabel}
                  description="Review or update your personal information."
                >
                  <Link
                    to={manageProfilePath}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-black text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                  >
                    Manage
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </SettingRow>

                <SettingRow
                  icon={KeyRound}
                  title="Password & Security"
                  description="Change the password used to access your account."
                >
                  <ActionButton onClick={openPasswordModal}>
                    Change Password
                  </ActionButton>
                </SettingRow>
              </SettingsSection>

              {/* Appearance */}
              <SettingsSection
                icon={Sun}
                title="Appearance"
                description="Choose how SafeResponse looks on this device."
                tone="purple"
              >
                <SettingRow
                  icon={prefs.dark_mode ? Moon : Sun}
                  title="Dark Mode"
                  description="Switch between light and dark appearance."
                >
                  <Toggle
                    checked={Boolean(prefs.dark_mode)}
                    onChange={(value) =>
                      commit(
                        (current) => ({ ...current, dark_mode: value }),
                        {
                          title: value ? "Dark mode enabled" : "Light mode enabled",
                          detail: "Appearance preference saved.",
                        }
                      )
                    }
                    label="Toggle dark mode"
                  />
                </SettingRow>
              </SettingsSection>

              {/* Notifications */}
              <SettingsSection
                icon={Smartphone}
                title="Notifications & Alerts"
                description="Control which advisory types you want to receive."
                tone="green"
              >
                <SettingRow
                  icon={Cloud}
                  title="Weather Alerts"
                  description="Receive important weather-related notices."
                >
                  <Toggle
                    checked={Boolean(prefs.weather_alerts)}
                    onChange={(value) =>
                      commit((current) => ({ ...current, weather_alerts: value }))
                    }
                    label="Toggle weather alerts"
                  />
                </SettingRow>

                <SettingRow
                  icon={Shield}
                  title="Local Advisories"
                  description="Receive MDRRMO local advisories and announcements."
                >
                  <Toggle
                    checked={Boolean(prefs.local_advisories)}
                    onChange={(value) =>
                      commit((current) => ({ ...current, local_advisories: value }))
                    }
                    label="Toggle local advisories"
                  />
                </SettingRow>

                <SettingRow
                  icon={Smartphone}
                  title="Drill Reminders"
                  description="Reminders for scheduled community drills."
                >
                  <Toggle
                    checked={Boolean(prefs.drill_reminders)}
                    onChange={(value) =>
                      commit((current) => ({ ...current, drill_reminders: value }))
                    }
                    label="Toggle drill reminders"
                  />
                </SettingRow>
              </SettingsSection>

              {/* Location */}
              <SettingsSection
                icon={MapPin}
                title="Location Access"
                description="Control whether location data can be used with reports."
                tone="amber"
              >
                <SettingRow
                  icon={MapPin}
                  title="Allow Location Access"
                  description="When enabled, GPS may be used when a service requires your location."
                >
                  <Toggle
                    checked={Boolean(prefs.location_access)}
                    onChange={handleLocationToggle}
                    label="Toggle location access"
                  />
                </SettingRow>
              </SettingsSection>

              {/* Data & Privacy */}
              <SettingsSection
                icon={Download}
                title="Data & Privacy"
                description="Export a copy of the records linked to your account."
                tone="blue"
              >
                <SettingRow
                  icon={Download}
                  title="Export My Data"
                  description="Download a JSON file of records linked to your account."
                >
                  <ActionButton onClick={handleExportData} disabled={exporting}>
                    {exporting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Preparing...
                      </>
                    ) : (
                      "Export Data"
                    )}
                  </ActionButton>
                </SettingRow>
              </SettingsSection>

              {/* Session */}
              <SettingsSection
                icon={LogOut}
                title="Session"
                description="Sign out or reset your preferences on this device."
                tone="red"
              >
                <SettingRow
                  icon={RotateCcw}
                  title="Reset Preferences"
                  description="Restore all settings to their default values."
                >
                  <ActionButton onClick={handleReset} danger>
                    Reset
                  </ActionButton>
                </SettingRow>

                <SettingRow
                  icon={LogOut}
                  title="Sign Out"
                  description="Sign out of SafeResponse on this device."
                  danger
                >
                  <ActionButton onClick={handleSignOut} danger>
                    Sign Out
                  </ActionButton>
                </SettingRow>
              </SettingsSection>
            </div>
          </div>
        </section>
      </div>

      {/* Password Modal */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60 p-4"
          onClick={closePasswordModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-modal-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2
                id="password-modal-title"
                className="text-lg font-black text-slate-800 dark:text-white"
              >
                Change Password
              </h2>
              <button
                type="button"
                onClick={closePasswordModal}
                disabled={pwBusy}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              {pwError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{pwError}</p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    value={pwForm.currentPassword}
                    onChange={(e) =>
                      setPwForm((prev) => ({
                        ...prev,
                        currentPassword: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-10 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  New Password
                </label>
                <input
                  type={showPw ? "text" : "password"}
                  value={pwForm.newPassword}
                  onChange={(e) =>
                    setPwForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  autoComplete="new-password"
                  minLength={6}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Confirm New Password
                </label>
                <input
                  type={showPw ? "text" : "password"}
                  value={pwForm.confirmPassword}
                  onChange={(e) =>
                    setPwForm((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  autoComplete="new-password"
                  minLength={6}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  disabled={pwBusy}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {pwBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Password"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}