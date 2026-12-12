import { useEffect, useState } from "react";
import { ArrowLeft, Check, LogOut, RefreshCw } from "lucide-react";
import { api } from "../lib/adminApi";
import { AdminSettings } from "./AdminSettings";
import { ContentEditor } from "./ContentEditor";
import type { SiteContent } from "../lib/siteContent";
interface RequestItem {
  reference: string;
  name: string;
  phone: string;
  service: string;
  dentist: string;
  preferredDate: string;
  preferredTime: string;
  message: string;
  createdAt: string;
  status: string;
  notification: string;
  staffNote: string;
  appointmentAt: string;
  assignedDentist: string;
  durationMinutes?: number;
}
interface State {
  version: number;
  revisions: { version: number; savedAt: string }[];
  counts: Record<string, Record<string, number>>;
  content: SiteContent;
  requests: RequestItem[];
}
export default function Admin() {
  const [state, setState] = useState<State | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"requests" | "content" | "settings">(
    "requests",
  );
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [draftVersion, setDraftVersion] = useState(0);
  const [draft, setDraft] = useState<SiteContent | null>(null);
  const load = async () => {
    const next = await api("state");
    setState(next);
    if (!draft || JSON.stringify(draft) === JSON.stringify(state?.content)) {
      setDraft(structuredClone(next.content));
      setDraftVersion(next.version);
    }
    return next;
  };
  useEffect(() => {
    document.title = "Staff workspace | Jaskani Dental Care";
    api("state")
      .then((next) => {
        setState(next);
        setDraft(structuredClone(next.content));
        setDraftVersion(next.version);
      })
      .catch(() => {});
  }, []);
  const dirty = Boolean(
    draft && state && JSON.stringify(draft) !== JSON.stringify(state.content),
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!state)
    return (
      <main className="admin-login">
        <a href="/" className="action-text">
          <ArrowLeft size={16} />
          Back to website
        </a>
        <div>
          <p className="eyebrow">Jaskani Dental Care</p>
          <h1>Clinic workspace</h1>
          <p>Sign in to manage appointment requests and website content.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void attempt(async () => {
                await api("login", "POST", { password });
                setPassword("");
                await load();
              });
            }}
          >
            <label htmlFor="admin-password">
              Staff password
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button className="action-primary" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          {error && (
            <p role="alert" className="admin-error">
              {error}
            </p>
          )}
        </div>
      </main>
    );
  const publish = () =>
    attempt(async () => {
      const next = await api("content", "PUT", {
        version: draftVersion,
        content: draft,
      });
      setState((s) => s && { ...s, ...next });
      setDraft(structuredClone(next.content));
      setDraftVersion(next.version);
      setNotice(
        "Published. The website will use this content on its next page load.",
      );
    });
  return (
    <main className="admin-page">
      <header>
        <div>
          <a href="/" className="action-text">
            <ArrowLeft size={15} />
            Website
          </a>
          <h1>Clinic workspace</h1>
        </div>
        <button
          className="action-text"
          onClick={() =>
            void attempt(async () => {
              if (
                dirty &&
                !confirm(
                  "You have unpublished changes. Sign out and discard them?",
                )
              )
                return;
              await api("logout", "POST", {});
              setState(null);
              setDraft(null);
            })
          }
        >
          <LogOut size={16} />
          Sign out
        </button>
      </header>
      <nav className="admin-tabs">
        <button
          className={tab === "requests" ? "active" : ""}
          onClick={() => setTab("requests")}
        >
          Appointment requests{" "}
          <span>{state.requests.filter((r) => r.status === "new").length}</span>
        </button>
        <button
          className={tab === "content" ? "active" : ""}
          onClick={() => setTab("content")}
        >
          Website content
        </button>
        <button
          className={tab === "settings" ? "active" : ""}
          onClick={() => setTab("settings")}
        >
          Account & email
        </button>
      </nav>
      {error && (
        <div role="alert" className="admin-error">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="admin-success">
          <Check size={16} />
          {notice}
        </div>
      )}
      {tab === "requests" ? (
        <>
          <div className="admin-toolbar">
            <label>
              Show{" "}
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">All requests</option>
                {["new", "contacted", "confirmed", "cancelled"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              className="action-text"
              disabled={busy}
              onClick={() =>
                void attempt(async () => {
                  await load();
                })
              }
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
          <div className="metrics-grid">
            {[
              "appointment_start",
              "appointment_sent",
              "call",
              "whatsapp",
              "directions",
              "treatment_select",
            ].map((event) => (
              <div key={event}>
                <strong>
                  {Object.values(state.counts || {}).reduce(
                    (total, day) => total + (day[event] || 0),
                    0,
                  )}
                </strong>
                <span>{event.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
          <p className="admin-help">
            Contact the patient to agree a time before marking a request
            confirmed. Confirmations here do not send patient messages. Times
            are in Pakistan time; set a realistic duration for each visit.
            Overlapping appointments for the same dentist are blocked.
          </p>
          <div className="request-list">
            {state.requests
              .filter((r) => filter === "all" || r.status === filter)
              .map((request) => (
                <RequestCard
                  key={`${request.reference}-${request.status}-${request.appointmentAt}-${request.staffNote}`}
                  request={request}
                  dentists={state.content.dentists}
                  busy={busy}
                  onSave={(patch) =>
                    void attempt(async () => {
                      await api(
                        `requests/${request.reference}`,
                        "PATCH",
                        patch,
                      );
                      await load();
                      setNotice("Appointment request updated.");
                    })
                  }
                  onDelete={() => {
                    if (
                      confirm(
                        "Permanently delete this appointment request and its personal details?",
                      )
                    )
                      void attempt(async () => {
                        await api(
                          `requests/${request.reference}`,
                          "DELETE",
                          {},
                        );
                        await load();
                        setNotice("Request deleted.");
                      });
                  }}
                />
              ))}
          </div>
          {state.requests.filter((r) => filter === "all" || r.status === filter)
            .length === 0 && (
            <p className="admin-empty">
              No requests to show. New website requests will appear here.
            </p>
          )}
        </>
      ) : tab === "settings" ? (
        <AdminSettings />
      ) : (
        draft && (
          <ContentEditor
            draft={draft}
            setDraft={setDraft}
            busy={busy}
            dirty={dirty}
            onPublish={() => void publish()}
            revisions={state.revisions || []}
            onDiscard={() => {
              if (confirm("Discard unpublished changes?")) {
                setDraft(structuredClone(state.content));
                setDraftVersion(state.version);
              }
            }}
            onRestore={(version) =>
              void attempt(async () => {
                const previous = await api(`revisions/${version}`);
                setDraft(previous.content);
                setNotice(
                  "Backup loaded as a draft. Preview it, then publish to restore.",
                );
              })
            }
          />
        )
      )}
    </main>
  );
}
function RequestCard({
  request,
  dentists,
  busy,
  onSave,
  onDelete,
}: {
  request: RequestItem;
  dentists: SiteContent["dentists"];
  busy: boolean;
  onSave: (patch: object) => void;
  onDelete: () => void;
}) {
  const [status, setStatus] = useState(request.status);
  const [note, setNote] = useState(request.staffNote);
  const initialTime = request.appointmentAt
    ? new Date(Date.parse(request.appointmentAt) + 5 * 3600000)
        .toISOString()
        .slice(0, 16)
    : "";
  const [time, setTime] = useState(initialTime);
  const [dentist, setDentist] = useState(
    request.assignedDentist || request.dentist,
  );
  const [duration, setDuration] = useState(request.durationMinutes || 30);

  return (
    <article className="request-card">
      <div className="request-heading">
        <div>
          <span className={`request-status status-${request.status}`}>
            {request.status}
          </span>
          <h2>{request.name}</h2>
          <a href={`tel:${request.phone}`}>{request.phone}</a>
        </div>
        <div>
          <strong>{request.reference}</strong>
          <p>
            {new Date(request.createdAt).toLocaleString("en-PK", {
              timeZone: "Asia/Karachi",
            })}
          </p>
        </div>
      </div>
      <dl>
        <div>
          <dt>Treatment</dt>
          <dd>{request.service}</dd>
        </div>
        <div>
          <dt>Dentist preference</dt>
          <dd>{request.dentist || "No preference"}</dd>
        </div>
        <div>
          <dt>Preferred day/time</dt>
          <dd>
            {[request.preferredDate, request.preferredTime]
              .filter(Boolean)
              .join(" · ") || "Flexible"}
          </dd>
        </div>
        <div>
          <dt>Email notification</dt>
          <dd>{request.notification}</dd>
        </div>
      </dl>
      {request.message && <p className="patient-note">{request.message}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            status,
            staffNote: note,
            assignedDentist: dentist,
            durationMinutes: duration,
            appointmentAt: time
              ? new Date(`${time}:00+05:00`).toISOString()
              : "",
          });
        }}
      >
        <div className="admin-fields">
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["new", "contacted", "confirmed", "cancelled"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {status === "confirmed" && (
            <>
              <label>
                Agreed dentist
                <select
                  value={dentist}
                  onChange={(e) => setDentist(e.target.value)}
                  required
                >
                  <option value="">Select dentist</option>
                  {dentist && !dentists.some((d) => d.name === dentist) && (
                    <option value={dentist}>
                      {dentist} (no longer listed)
                    </option>
                  )}
                  {dentists.map((d) => (
                    <option key={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Agreed time (Pakistan)
                <input
                  type="datetime-local"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Duration (minutes)
                <input
                  type="number"
                  min="15"
                  max="240"
                  step="15"
                  required
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                />
              </label>
            </>
          )}
          <label>
            Staff note
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={2}
            />
          </label>
        </div>
        <div className="request-actions">
          <button className="action-primary" disabled={busy}>
            Save update
          </button>
          <a
            href={`https://wa.me/${request.phone.replace(/\D/g, "").replace(/^0/, "92")}?text=${encodeURIComponent(`Hello ${request.name}, this is Jaskani Dental Care following up on your appointment request ${request.reference}.`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Contact on WhatsApp
          </a>
          <button
            type="button"
            disabled={busy}
            className="delete-request"
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      </form>
    </article>
  );
}
