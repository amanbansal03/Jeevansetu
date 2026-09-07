import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const STAGES = [
  { title: "SOS", body: "One tap in the app, a Hindi or English IVR call, or an SMS to “JSOS” — even a caregiver can trigger it for someone else." },
  { title: "Coverage check", body: "We check if a verified ambulance is live in your area. If not, you're queued with a parallel line to 112 — never a false “ambulance found.”" },
  { title: "Dispatch", body: "The nearest matching ambulance — private, hospital, or NGO — is assigned by GPS, tier, and equipment on board." },
  { title: "Live tracking", body: "You and the hospital both watch the same ETA, refreshed every 30 seconds, until wheels reach the gate." },
  { title: "Hospital handoff", body: "Vitals, ETA and specialty needs reach the ER before the patient does, with a bed held if one's free." },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[1.1fr,0.9fr] md:py-28">
          <div>
            <p className="mb-5 text-sm font-medium text-signal-dark">A national ambulance aggregator for India</p>
            <h1 className="font-display text-4xl font-semibold leading-[1.1] text-navy md:text-5xl">
              Every call for an ambulance deserves a vehicle you can watch arrive.
            </h1>
            <p className="mt-6 max-w-prose text-lg leading-relaxed text-ink/70">
              India's 112 connects you to help. JeevanSetu makes sure the ambulance that answers is
              verified, equipped, and trackable from your phone to the hospital's front door —
              in Hindi, English, or over SMS on a 2G line.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to={user ? "/sos" : "/login"}
                className="rounded-full bg-signal px-7 py-3.5 text-base font-semibold text-white shadow-sm shadow-signal/30 hover:bg-signal-dark"
              >
                Request an ambulance
              </Link>
              <Link to="/coverage" className="text-base font-medium text-navy underline decoration-line underline-offset-4 hover:decoration-navy">
                See where we're live
              </Link>
            </div>
            <p className="mt-6 text-sm text-ink/50">
              We run alongside 112 and state EMS — never in place of them. You can always dial 112 directly.
            </p>
          </div>

          <div className="relative rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-ink/50">
              <span>Live trip · Patna → Patna Medical College</span>
              <span className="flex items-center gap-1.5 text-verified">
                <span className="h-1.5 w-1.5 rounded-full bg-verified pulse-dot" /> tracking
              </span>
            </div>
            <div className="mt-4 h-56 rounded-xl bg-[radial-gradient(circle_at_30%_30%,#eef2f6,transparent_60%)] bg-navy/5">
              <svg viewBox="0 0 400 220" className="h-full w-full">
                <line x1="20" y1="180" x2="380" y2="60" stroke="#E3DED4" strokeWidth="10" strokeLinecap="round" />
                <circle cx="20" cy="180" r="9" fill="#FF5A1F" />
                <circle cx="380" cy="60" r="9" fill="#12233D" />
                <circle cx="220" cy="112" r="7" fill="#1F7A4D">
                  <animate attributeName="cx" values="20;220;380" dur="6s" repeatCount="indefinite" />
                  <animate attributeName="cy" values="180;112;60" dur="6s" repeatCount="indefinite" />
                </circle>
                <text x="10" y="205" fontSize="11" fill="#151A21" opacity="0.6">Pickup</text>
                <text x="335" y="45" fontSize="11" fill="#151A21" opacity="0.6">ER</text>
              </svg>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-paper p-3">
                <p className="text-lg font-semibold text-navy">6 min</p>
                <p className="text-xs text-ink/50">ETA</p>
              </div>
              <div className="rounded-lg bg-paper p-3">
                <p className="text-lg font-semibold text-navy">ALS</p>
                <p className="text-xs text-ink/50">Tier</p>
              </div>
              <div className="rounded-lg bg-paper p-3">
                <p className="text-lg font-semibold text-navy">Bed held</p>
                <p className="text-xs text-ink/50">Hospital</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flow */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-display text-2xl font-semibold text-navy">SOS to handoff, in five steps</h2>
        <div className="mt-10 grid gap-8 md:grid-cols-5">
          {STAGES.map((s, i) => (
            <div key={s.title} className="border-t-2 border-navy pt-4">
              <p className="text-xs font-medium text-ink/40">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-2 font-display text-lg font-semibold text-navy">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="font-display text-2xl font-semibold text-navy">Built for everyone in the chain</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { role: "Patient / caregiver", body: "One-tap SOS, live ETA, and a caregiver mode that lets family trigger help for someone who can't." },
              { role: "Driver", body: "Turn-by-turn dispatch, vitals upload, and an offline queue for patchy network." },
              { role: "Dispatcher", body: "The full live fleet on one map, with override and a replayable event history." },
              { role: "Hospital", body: "Vitals and ETA before the ambulance arrives, and a bed reserved if one's free." },
            ].map((r) => (
              <div key={r.role} className="rounded-xl border border-line p-5">
                <h3 className="font-semibold text-navy">{r.role}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/65">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
