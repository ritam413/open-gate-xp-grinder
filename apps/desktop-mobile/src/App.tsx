import { calculateLevelAndRank, mapSubjectToAttribute } from "@gate/rpg-engine";
import {
  AttributeChip,
  BossHpBar,
  FIERY_OCEAN_COLORS,
  RankBadge,
  XpBar,
} from "@gate/ui";

const PREVIEW_XP = 900;
const PREVIEW_SUBJECT = "Operating Systems";

/**
 * Walking-skeleton shell for the Tauri 2.0 desktop/mobile app.
 *
 * Uses local preview data from `@gate/rpg-engine` until Supabase Auth,
 * worker URL settings, and the State Triad land in Stages 5 and 6.
 */
export function App() {
  const progress = calculateLevelAndRank(PREVIEW_XP);
  const attribute = mapSubjectToAttribute(PREVIEW_SUBJECT);

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "2rem",
        background: FIERY_OCEAN_COLORS.voidBg, // Changing this updates the page background color
        color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the body text color
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ maxWidth: 880, margin: "0 auto", display: "grid", gap: "1.25rem" }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            paddingBottom: "1rem",
            borderBottom: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the navbar divider border color
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.75rem", letterSpacing: "-0.02em" }}>
              GATE XP Farmer
            </h1>
            <p
              style={{
                margin: "0.25rem 0 0",
                color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the subtitle text color
                fontSize: "0.9rem",
              }}
            >
              Local preview shell (Lv. {progress.level}). Supabase, Sentry, and PostHog are optional until deploy.
            </p>
          </div>
          <RankBadge totalXp={PREVIEW_XP} />
        </header>

        <section
          style={{
            background: FIERY_OCEAN_COLORS.surfaceInk, // Changing this updates the card box background color
            border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the card box border color
            borderRadius: 12,
            padding: "1.25rem",
            display: "grid",
            gap: "1rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <AttributeChip attribute={attribute} />
            <span
              style={{
                color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the card caption text color
                fontSize: "0.875rem",
              }}
            >
              Sample subject: {PREVIEW_SUBJECT}
            </span>
          </div>
          <XpBar totalXp={PREVIEW_XP} comboCount={3} />
          <BossHpBar
            bossName="Deadlock Leviathan (Preview)"
            weekNumber={1}
            weakAttribute={attribute}
            hpRemaining={720}
            hpMax={1000}
          />
        </section>

        <section
          style={{
            background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the status box background color
            border: `1px dashed ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the status box border color
            borderRadius: 12,
            padding: "1rem 1.25rem",
            fontSize: "0.9rem",
            lineHeight: 1.6,
          }}
        >
          <strong>Next up in this shell:</strong>
          <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem" }}>
            <li>Stage 5: Supabase PKCE login, worker URL modal, and optional Sentry/PostHog.</li>
            <li>Stage 6: TanStack Query, Zustand timer/SFX, and Redux RPG sync.</li>
            <li>Stage 7: Pen-and-paper Solve Arena, Mermaid diagrams, and Roadmap Planner.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
