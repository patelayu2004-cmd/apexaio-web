import { useEffect, useState } from "react";
import { AdminPanel } from "./AdminPanel";
import apexLogo from "./assets/apexaio.png";

type SiteModule = {
  name: string;
  code: string;
  status: "live" | "coming";
  summary: string;
  tags: string[];
};

const SUPPORTED_SITES: SiteModule[] = [
  {
    name: "Apple India",
    code: "APL",
    status: "live",
    summary:
      "Pre-Session & Turbo preload modes for apple.com/in with Home Delivery and In-Store Pickup across BKC, Borivali, Pune, Saket, Noida, and Hebbal.",
    tags: ["Turbo Preload", "In-Store Pickup", "3DS TG Link"],
  },
  {
    name: "Nike IN",
    code: "NKE",
    status: "live",
    summary:
      "Native iOS app channel for app-exclusive releases, 1-click Refresh Login without OTP, automatic NIKEX SKU resolution, and instant UPI QR checkout.",
    tags: ["App Exclusives", "UPI QR", "No-OTP Refresh"],
  },
  {
    name: "District",
    code: "DIS",
    status: "live",
    summary:
      "High-concurrency queue engine supporting proxy and phone modes, live ahead-of-you telemetry, pass extraction, and instant stand carting.",
    tags: ["Queue Engine", "Live Passes", "Multi-Proxy"],
  },
  {
    name: "TicketGenie",
    code: "TGN",
    status: "live",
    summary:
      "Built for high-demand IPL & stadium drops with rapid seat/stand monitoring, multi-profile scaling, and automated checkout alerts.",
    tags: ["IPL & Cricket", "Fast Monitor", "Auto-Retry"],
  },
  {
    name: "Thumpn",
    code: "THM",
    status: "live",
    summary:
      "Low-latency event drop monitor engineered for rapid ticket waves with proxy rotation and clean multi-task execution.",
    tags: ["Event Drops", "Proxy Rotation", "Low Latency"],
  },
  {
    name: "BookMyShow",
    code: "BMS",
    status: "coming",
    summary:
      "Next-generation queued and non-queued stadium & concert automation with UPI and Card flows. Currently in private beta.",
    tags: ["Queued & Non-Queued", "UPI / Card", "Private Beta"],
  },
];

const FAQS = [
  {
    q: "What operating systems does Apex AIO support?",
    a: "Apex AIO runs natively on macOS (Apple Silicon & Intel) and Windows with a compiled Go engine under the hood and a modern desktop dashboard.",
  },
  {
    q: "How do checkouts work for UPI and 3DS cards in India?",
    a: "Nike IN generates live UPI intent QR codes straight inside the UI and pushes them to your Telegram. Apple IN submits your card and sends the 3DS OTP link to Telegram so you finish in seconds.",
  },
  {
    q: "Does Nike IN support app-exclusive drops?",
    a: "Yes. Our Nike IN module talks directly to the Nike India iOS app channel, resolves product IDs to NIKEX SKUs automatically, and lets you refresh sessions without re-entering OTPs.",
  },
  {
    q: "When is BookMyShow launching?",
    a: "BookMyShow is currently in private testing and will roll out as a free update to all active Apex AIO members.",
  },
];

const LIVE_ROWS = [
  {
    site: "Apple India",
    item: "iPhone 18 Pro 256GB · BKC",
    mode: "Turbo Preload",
    status: "3DS Link Sent",
    tone: "pill-green",
  },
  {
    site: "Nike IN",
    item: "Air Jordan 4 Retro · UK 9",
    mode: "iOS App Channel",
    status: "UPI QR Ready",
    tone: "pill-ember",
  },
  {
    site: "District",
    item: "Coldplay Mumbai · Standing",
    mode: "Queue Engine",
    status: "Pass Extracted",
    tone: "pill-green",
  },
  {
    site: "TicketGenie",
    item: "RCB Chinnaswamy · Stand A",
    mode: "Fast Monitor",
    status: "Carted · 2x",
    tone: "pill-blue",
  },
  {
    site: "Thumpn",
    item: "VIP Early Access Wave",
    mode: "Multi-Proxy",
    status: "Checkout Complete",
    tone: "pill-green",
  },
];

const ACCESS_HASH =
  "949f8b17ceaff12fbe8095bf7a6f8fd2033b44d648c9b9b4c087866247faf013";
const ACCESS_KEY = "apexaio_gate_v1";

async function sha256Hex(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function App() {
  const [adminView, setAdminView] = useState<boolean>(
    () => window.location.hash.toLowerCase() === "#admin",
  );
  const [unlocked, setUnlocked] = useState<boolean>(
    () => sessionStorage.getItem(ACCESS_KEY) === ACCESS_HASH,
  );
  const [passInput, setPassInput] = useState("");
  const [passError, setPassError] = useState<string | null>(null);
  const [checkingPass, setCheckingPass] = useState(false);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [contact, setContact] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onHash = () => setAdminView(window.location.hash.toLowerCase() === "#admin");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (adminView) {
    return (
      <AdminPanel
        onBack={() => {
          window.location.hash = "";
          setAdminView(false);
        }}
      />
    );
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!passInput.trim()) return;
    setCheckingPass(true);
    setPassError(null);
    try {
      const digest = await sha256Hex(passInput.trim());
      if (digest === ACCESS_HASH) {
        sessionStorage.setItem(ACCESS_KEY, ACCESS_HASH);
        setUnlocked(true);
      } else {
        setPassError("Invalid access password.");
      }
    } catch {
      setPassError("Could not verify password in this browser context.");
    } finally {
      setCheckingPass(false);
    }
  }

  function handleWaitlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!contact.trim()) return;
    setSubmitted(true);
  }

  if (!unlocked) {
    return (
      <div className="gate-wrap">
        <form className="gate-card" onSubmit={(e) => void handleUnlock(e)}>
          <img src={apexLogo} alt="Apex AIO" className="gate-logo" />
          <div className="eyebrow" style={{ marginBottom: 0 }}>
            apexaio.in · Private Preview
          </div>
          <h1>Enter Access Password</h1>
          <p>This link is password protected. Enter the invite password to continue.</p>
          <input
            type="password"
            placeholder="Access password"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            autoFocus
            autoComplete="current-password"
          />
          {passError && <div className="gate-err">{passError}</div>}
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={checkingPass}
          >
            {checkingPass ? "Validating…" : "Unlock apexaio.in →"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <header className="nav-wrap">
        <div className="container nav">
          <a href="#" className="brand">
            <img src={apexLogo} alt="Apex AIO" />
            <span>Apex AIO</span>
            <span className="brand-tag">v1.0</span>
          </a>

          <nav className="nav-links">
            <a href="#sites">Supported Sites</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <a href="/guide/">Guides</a>
          </nav>

          <div className="nav-actions">
            <a href="#admin" className="btn btn-ghost">
              Admin
            </a>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSubmitted(false);
                setWaitlistOpen(true);
              }}
            >
              Get Access
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="container">
            <div className="hero-pill">
              <span className="pulse-dot" />
              <span>apexaio.in · India&apos;s Premier AIO Automation Suite</span>
            </div>

            <h1>
              Built to <span className="grad-text">Dominate</span> Every Indian Drop.
            </h1>

            <p className="hero-sub">
              One native Go-powered suite for Apple India, Nike IN, District, TicketGenie,
              Thumpn, and BookMyShow. Zero browser bloat — pure speed from monitor to checkout.
            </p>

            <div className="hero-cta">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  setSubmitted(false);
                  setWaitlistOpen(true);
                }}
              >
                Request License Key →
              </button>
              <a href="#sites" className="btn btn-ghost btn-lg">
                View 6 Supported Sites
              </a>
            </div>

            <div className="hero-meta">
              macOS &amp; Windows · Native Go Engine · Instant Telegram UPI &amp; 3DS Alerts
            </div>

            {/* App Preview */}
            <div className="mockup-shell">
              <div className="mockup-inner">
                <div className="mockup-bar">
                  <div className="window-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="mockup-title">ApexAIO v1.0.0 — Live Task Engine</div>
                  <div className="mockup-badge">● Engine Online</div>
                </div>
                <table className="mockup-table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Target</th>
                      <th>Mode</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LIVE_ROWS.map((row) => (
                      <tr key={row.site}>
                        <td className="strong">{row.site}</td>
                        <td>{row.item}</td>
                        <td className="mono">{row.mode}</td>
                        <td>
                          <span className={`pill ${row.tone}`}>{row.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stats */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-val grad-text">6</div>
                <div className="stat-lbl">Indian Drop Modules</div>
              </div>
              <div className="stat-card">
                <div className="stat-val">&lt;800ms</div>
                <div className="stat-lbl">App &amp; HTTP ATC Speed</div>
              </div>
              <div className="stat-card">
                <div className="stat-val">UPI + 3DS</div>
                <div className="stat-lbl">Instant Telegram Handoff</div>
              </div>
              <div className="stat-card">
                <div className="stat-val">24/7</div>
                <div className="stat-lbl">Member Discord &amp; Updates</div>
              </div>
            </div>
          </div>
        </section>

        {/* Supported Sites */}
        <section id="sites" className="section">
          <div className="container">
            <div className="section-head">
              <div className="eyebrow">Supported Sites</div>
              <h2>Every Major Indian Store &amp; Ticketing Drop</h2>
              <p>
                Purpose-built modules tailored specifically for Indian payment rails, queues, and
                app-only releases — not generic international ports.
              </p>
            </div>

            <div className="sites-grid">
              {SUPPORTED_SITES.map((site) => (
                <article
                  key={site.name}
                  className={`site-card ${site.status === "coming" ? "coming" : ""}`}
                >
                  <div className="site-top">
                    <div className="site-icon">{site.code}</div>
                    {site.status === "live" ? (
                      <span className="pill pill-green">● Live</span>
                    ) : (
                      <span className="pill pill-soon">Coming Soon</span>
                    )}
                  </div>
                  <h3>{site.name}</h3>
                  <p>{site.summary}</p>
                  <div className="site-tags">
                    {site.tags.map((t) => (
                      <span key={t} className="site-tag">
                        {t}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="section">
          <div className="container">
            <div className="section-head">
              <div className="eyebrow">Architecture</div>
              <h2>Engineered Like a Trading Desk</h2>
              <p>
                Clean UI on the outside, ruthless concurrency and request-level precision underneath.
              </p>
            </div>

            <div className="bento">
              <div className="bento-card">
                <span className="bento-kicker">01 · NATIVE GO CORE</span>
                <h3>Request-Level Speed, Zero Browser Lag</h3>
                <p>
                  Run dozens of concurrent Apple IN, Nike App, and District tasks from one lightweight
                  binary with custom TLS fingerprints and HTTP/2 connection reuse.
                </p>
              </div>
              <div className="bento-card">
                <span className="bento-kicker">02 · INDIAN CHECKOUT RAILS</span>
                <h3>UPI QR Codes &amp; 3DS Links Straight to Telegram</h3>
                <p>
                  Scan Nike App UPI QRs directly from the dashboard or Telegram, and receive instant
                  Apple India 3DS OTP links the second your card is submitted.
                </p>
              </div>
              <div className="bento-card">
                <span className="bento-kicker">03 · SESSION &amp; PROXY SUITE</span>
                <h3>1-Click Refresh Login &amp; Live Proxy Tester</h3>
                <p>
                  Rotate Nike sessions without waiting for new OTPs, pre-mint Apple session jars, and
                  benchmark proxy latency before drop time.
                </p>
              </div>
              <div className="bento-card">
                <span className="bento-kicker">04 · REAL-TIME TELEMETRY</span>
                <h3>In-House Terminal &amp; Queue Monitor</h3>
                <p>
                  Track live queue positions, warmed sessions, extracted passes, and task logs in real
                  time over SSE without leaving the app.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="section">
          <div className="container">
            <div className="section-head">
              <div className="eyebrow">Membership</div>
              <h2>Simple, Transparent Access</h2>
              <p>
                Limited keys per wave to keep success rates high across every Indian drop.
              </p>
            </div>

            <div className="pricing-grid">
              <div className="price-card">
                <div className="eyebrow" style={{ marginBottom: 0 }}>
                  Monthly
                </div>
                <h3>Apex AIO Monthly</h3>
                <div className="price-amount">
                  ₹3,999 <span>/ month</span>
                </div>
                <ul className="price-list">
                  <li>All 5 live modules + BookMyShow on release</li>
                  <li>Unlimited tasks, profiles &amp; proxy lists</li>
                  <li>Telegram UPI QR &amp; 3DS checkout alerts</li>
                  <li>Private member Discord &amp; drop guides</li>
                </ul>
                <button
                  type="button"
                  className="btn btn-ghost btn-lg"
                  onClick={() => {
                    setSubmitted(false);
                    setWaitlistOpen(true);
                  }}
                >
                  Join Next Restock
                </button>
              </div>

              <div className="price-card featured">
                <div className="eyebrow" style={{ marginBottom: 0 }}>
                  Most Popular · Renewal
                </div>
                <h3>Apex AIO Pro</h3>
                <div className="price-amount">
                  ₹14,999 <span>/ initial + ₹1,999/mo</span>
                </div>
                <ul className="price-list">
                  <li>Everything in Monthly + priority module beta</li>
                  <li>Early access to BookMyShow private beta</li>
                  <li>Dedicated release-day setup support</li>
                  <li>Key reset &amp; dual-OS license (macOS + Win)</li>
                </ul>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    setSubmitted(false);
                    setWaitlistOpen(true);
                  }}
                >
                  Apply for Pro Key →
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="section">
          <div className="container">
            <div className="section-head">
              <div className="eyebrow">FAQ</div>
              <h2>Common Questions</h2>
            </div>

            <div className="faq-list">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q} className="faq-item">
                    <button
                      type="button"
                      className="faq-q"
                      onClick={() => setOpenFaq(open ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <span style={{ color: "var(--apex-bright)", fontSize: 18 }}>
                        {open ? "−" : "+"}
                      </span>
                    </button>
                    {open && <div className="faq-a">{item.a}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="section">
          <div className="container">
            <div className="cta-box">
              <h2>Ready for the Next Drop?</h2>
              <p>
                Reserve your spot for the next Apex AIO key wave and get notified on Discord before
                slots open.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  setSubmitted(false);
                  setWaitlistOpen(true);
                }}
              >
                Request Access on apexaio.in →
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div className="brand" style={{ fontSize: 16 }}>
            <img src={apexLogo} alt="Apex AIO" style={{ width: 26, height: 26 }} />
            <span>apexaio.in</span>
          </div>
          <div className="footer-links">
            <a href="#sites">Supported Sites</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <a href="/guide/">Guides</a>
          </div>
          <div>© {new Date().getFullYear()} Apex AIO. Not affiliated with listed brands.</div>
        </div>
      </footer>

      {waitlistOpen && (
        <div className="modal-backdrop" onClick={() => setWaitlistOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Request Apex AIO Access</h3>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ height: 32, padding: "0 10px" }}
                onClick={() => setWaitlistOpen(false)}
              >
                ✕
              </button>
            </div>
            {submitted ? (
              <p style={{ color: "#4ade80", fontSize: 14.5, lineHeight: 1.5 }}>
                You&apos;re on the list! We&apos;ll reach out to <strong>{contact}</strong> when the
                next key wave opens.
              </p>
            ) : (
              <form
                onSubmit={handleWaitlistSubmit}
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <p style={{ color: "var(--text-dim)", fontSize: 14 }}>
                  Drop your Discord username or email to get notified for the next Apex AIO key
                  release.
                </p>
                <input
                  type="text"
                  placeholder="Discord handle or email (e.g. ayush#0001)"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary">
                  Join Waitlist
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
