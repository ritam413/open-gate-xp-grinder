/**
 * @file Component tests verifying `@gate/ui` Stage 1 primitives (`RankBadge`, `XpBar`, `BossHpBar`) render expected ARIA attributes and state transitions.
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BossHpBar, RankBadge, XpBar } from "../index.js";

describe("@gate/ui Stage 1 RPG primitives", () => {
  it("renders RankBadge and XpBar from quadratic XP curve", () => {
    render(
      <>
        <RankBadge totalXp={2500} />
        <XpBar totalXp={2500} comboCount={4} />
      </>,
    );

    expect(screen.getByText(/Lv\. 5 · Apprentice/i)).toBeInTheDocument();
    expect(screen.getByText(/2,500 XP/i)).toBeInTheDocument();
    expect(screen.getByText(/4x Solve Combo/i)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /level 5 progress/i })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });

  it("renders Weekly Boss weak attribute and defeated state cleanly", () => {
    const { rerender } = render(
      <BossHpBar
        bossName="Automata Leviathan"
        weekNumber={3}
        weakAttribute="Mind"
        hpRemaining={180}
        hpMax={300}
      />,
    );

    expect(screen.getByText(/Automata Leviathan/i)).toBeInTheDocument();
    expect(screen.getByText(/Mind \(CS Core\)/i)).toBeInTheDocument();
    expect(screen.getByText(/180 \/ 300 HP/i)).toBeInTheDocument();

    rerender(
      <BossHpBar
        bossName="Automata Leviathan"
        weekNumber={3}
        weakAttribute="Mind"
        hpRemaining={0}
        hpMax={300}
      />,
    );

    expect(screen.getByText(/DEFEATED/i)).toBeInTheDocument();
  });
});
