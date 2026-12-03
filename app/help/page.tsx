"use client";

import { useState } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { FAQ_ITEMS } from "@/lib/pest-data";

const BUSINESS_WHATSAPP = (
  process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP || "919876543210"
).replace(/[^\d]/g, "");

export default function HelpPage() {
  const { toast } = useShieldGuard();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = () => {
    if (name.trim().length < 2) {
      toast("Enter your name.", true);
      return;
    }
    if (
      !/^\S+@\S+\.\S+$/.test(contact.trim()) &&
      !/^[+]?\d[\d\s-]{8,13}$/.test(contact.trim())
    ) {
      toast("Enter a valid email or phone.", true);
      return;
    }
    if (message.trim().length < 10) {
      toast("Message should be at least 10 characters.", true);
      return;
    }

    const waUrl = `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(
      `ShieldGuard Support Inquiry\nName: ${name.trim()}\nContact: ${contact.trim()}\nMessage: ${message.trim()}`
    )}`;
    setName("");
    setContact("");
    setMessage("");
    toast("Support message prepared. Opening WhatsApp.");
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <section className="w" style={{ maxWidth: 760, paddingBlock: 32 }}>
      <h1 style={{ fontSize: 28 }}>Help &amp; Safety</h1>

      <div
        className="alert"
        style={{ margin: "24px 0", alignItems: "center", flexWrap: "wrap" }}
      >
        <span style={{ fontSize: 22 }}>⚠️</span>
        <p style={{ margin: 0, flex: 1, minWidth: 220 }}>
          <b>Emergency pest alert.</b> For snakes, scorpions or wasp hives, keep
          your distance, keep children and pets away, and call emergency
          removal.
        </p>
        <a className="btn bp" href="tel:+919876543210">
          📞 Call Now
        </a>
      </div>

      <div className="card">
        {FAQ_ITEMS.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>

      <div className="card sm" style={{ marginTop: 24 }}>
        <h3>Contact support</h3>
        <p className="mut" style={{ margin: "4px 0 16px" }}>
          📞 +91 98765 43210 · ✉️ support@shieldguardpest.in
        </p>
        <div className="pills">
          <a className="btn bp" href="tel:+919876543210">
            📞 Call
          </a>
          <a
            className="btn bs"
            href={`https://wa.me/${BUSINESS_WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 WhatsApp
          </a>
          <a className="btn bs" href="mailto:support@shieldguardpest.in">
            ✉️ Email
          </a>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3>Send us a message</h3>
        <div className="grid" style={{ gap: 12 }}>
          <input
            className="in"
            placeholder="Your Name"
            aria-label="Your Name"
            value={name}
            onChange={(ev) => setName(ev.target.value)}
          />
          <input
            className="in"
            placeholder="Email or Phone"
            aria-label="Contact Email or Phone"
            value={contact}
            onChange={(ev) => setContact(ev.target.value)}
          />
          <textarea
            className="in"
            placeholder="How can we help?"
            aria-label="Message"
            value={message}
            onChange={(ev) => setMessage(ev.target.value)}
          />
          <button type="button" className="btn bp bw" onClick={handleSubmit}>
            Send Message
          </button>
        </div>
      </div>
    </section>
  );
}
