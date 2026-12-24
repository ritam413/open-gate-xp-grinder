import { FIERY_OCEAN_COLORS } from "@gate/ui";
import { LogIn, LogOut, Settings, ShieldCheck } from "lucide-react";

export interface AuthStatusBarProps {
  supabaseConfigured: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
}

/**
 * Compact header bar showing auth status (Preview Mode / Signed Out / Signed In)
 * alongside quick actions for PKCE sign-in and Worker Settings.
 */
export function AuthStatusBar({
  supabaseConfigured,
  userEmail,
  onSignIn,
  onSignOut,
  onOpenSettings,
}: AuthStatusBarProps) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" }}>
      <span
        style={{
          display: "inline-flex", alignItems: "center", gap: "0.35rem",
          padding: "0.35rem 0.65rem", borderRadius: 999, fontSize: "0.8rem",
          background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the auth status pill background color
          border: `1px solid ${supabaseConfigured ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the auth status pill border color
          color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the auth status pill text color
        }}
      >
        <ShieldCheck
          size={14}
          color={supabaseConfigured ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.amberGlow} // Changing this updates the auth status icon color
        />
        {!supabaseConfigured
          ? "Preview Mode (No Supabase)"
          : userEmail
            ? `Signed in: ${userEmail}`
            : "Signed out"}
      </span>

      {supabaseConfigured && !userEmail && (
        <button
          type="button"
          onClick={onSignIn}
          style={{
            display: "inline-flex", alignItems: "center", gap: "0.35rem",
            padding: "0.4rem 0.75rem", borderRadius: 8, cursor: "pointer", fontSize: "0.8rem", fontWeight: 600,
            background: FIERY_OCEAN_COLORS.cobalt, // Changing this updates the sign-in button background color
            border: "none",
            color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the sign-in button text color
          }}
        >
          <LogIn size={14} />
          Sign in (PKCE)
        </button>
      )}

      {supabaseConfigured && userEmail && (
        <button
          type="button"
          onClick={onSignOut}
          style={{
            display: "inline-flex", alignItems: "center", gap: "0.35rem",
            padding: "0.4rem 0.75rem", borderRadius: 8, cursor: "pointer", fontSize: "0.8rem", fontWeight: 600,
            background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the sign-out button background color
            border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the sign-out button border color
            color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the sign-out button text color
          }}
        >
          <LogOut size={14} />
          Sign out
        </button>
      )}

      <button
        type="button"
        onClick={onOpenSettings}
        style={{
          display: "inline-flex", alignItems: "center", gap: "0.35rem",
          padding: "0.4rem 0.75rem", borderRadius: 8, cursor: "pointer", fontSize: "0.8rem", fontWeight: 600,
          background: FIERY_OCEAN_COLORS.surfaceInk, // Changing this updates the worker settings button background color
          border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the worker settings button border color
          color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the worker settings button text color
        }}
      >
        <Settings size={14} />
        Worker Settings
      </button>
    </div>
  );
}
