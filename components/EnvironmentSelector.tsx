"use client";

import { ENVIRONMENTS } from "@/lib/pest-data";
import type { EnvironmentMode } from "@/lib/pricing";
import { EnvironmentIcon } from "./Icons";
import { useShieldGuard } from "./ShieldGuardProvider";

const MODES: EnvironmentMode[] = ["home", "campus", "farm", "commercial"];

export function EnvironmentSelector({
  wide4 = false,
}: {
  wide4?: boolean;
}) {
  const { environment, setEnvironment } = useShieldGuard();

  return (
    <div
      className={`modes${wide4 ? " w4" : ""}`}
      role="tablist"
      aria-label="Environment mode"
    >
      {MODES.map((mode) => {
        const active = environment === mode;
        return (
          <button
            key={mode}
            type="button"
            className={`mode${active ? " on" : ""}`}
            role="tab"
            aria-selected={active}
            onClick={() => setEnvironment(mode)}
          >
            <EnvironmentIcon mode={mode} />
            <span>{ENVIRONMENTS[mode].label}</span>
          </button>
        );
      })}
    </div>
  );
}
