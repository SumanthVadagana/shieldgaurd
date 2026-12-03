"use client";

import Link from "next/link";
import { EnvironmentSelector } from "@/components/EnvironmentSelector";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { PESTS_BY_ENV } from "@/lib/pest-data";
import {
  calculateEstimate,
  formatInr,
  PROPERTY_SIZES,
} from "@/lib/pricing";

export default function PricingPage() {
  const { environment, selectQuickPest } = useShieldGuard();
  const sizes = PROPERTY_SIZES[environment];
  const pests = PESTS_BY_ENV[environment];

  return (
    <section className="w" style={{ maxWidth: 900, paddingBlock: 32 }}>
      <h1 style={{ fontSize: 28 }}>Transparent pricing</h1>
      <p className="mut">
        Starting prices for mild infestations
        {environment === "farm" ? " by field size" : ""}. Moderate costs 25%
        more and severe 60% more. Pay only after service.
      </p>

      <EnvironmentSelector wide4 />

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Service</th>
              {sizes.map((size) => (
                <th key={size}>{size}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {pests.map((pest) => (
              <tr key={pest}>
                <td>
                  <b>{pest}</b>
                </td>
                {sizes.map((size) => (
                  <td key={size} className="mut">
                    {formatInr(
                      calculateEstimate(environment, pest, size, "Mild").minInr
                    )}
                  </td>
                ))}
                <td>
                  <button
                    type="button"
                    className="lnk"
                    style={{ whiteSpace: "nowrap" }}
                    onClick={() => selectQuickPest(pest)}
                  >
                    Get estimate
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td>
                <b>
                  {environment === "farm"
                    ? "General Crop Scouting"
                    : "General Pest Control"}
                </b>
              </td>
              {sizes.map((size) => (
                <td key={size} className="mut">
                  {formatInr(
                    calculateEstimate(environment, "general", size, "Mild")
                      .minInr
                  )}
                </td>
              ))}
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <p className="sm mut" style={{ marginTop: 16 }}>
        Final quote is confirmed after the on-site visit.
      </p>

      <div className="pills" style={{ marginTop: 20 }}>
        <Link href="/" className="btn bp">
          Get My Instant Estimate
        </Link>
        <a className="btn bs" href="tel:+919876543210">
          📞 Talk to an Expert
        </a>
      </div>
    </section>
  );
}
