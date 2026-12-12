import { useEffect, useState } from "react";
import { api } from "../lib/adminApi";
export function AdminSettings() {
  const [key, setKey] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    api("settings")
      .then((s) => {
        setKey(s.web3formsKey);
        setLoaded(true);
      })
      .catch((e) => setError(e.message));
  }, []);
  const save = async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-settings">
      <h2>Account & email</h2>
      <p>These settings take effect when saved.</p>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="admin-success">
          {notice}
        </p>
      )}
      <section className="cms-panel">
        <h3>Email notifications</h3>
        <p>
          Appointment requests are always kept in the staff inbox. To send email
          alerts too, connect the clinic’s Web3Forms form.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(async () => {
              await api("settings", "PUT", { web3formsKey: key.trim() });
              setNotice(
                "Email settings saved. Send one test booking from the website and check your email.",
              );
            });
          }}
        >
          <label>
            Public Web3Forms form access key
            <input
              value={key}
              onChange={(e) => setKey(e.target.value)}
              autoComplete="off"
              placeholder="Paste the form access key"
            />
          </label>
          <p className="admin-help">
            This is a public form key, not an email password. Leave it empty to
            turn off email alerts. Change the receiving email address inside
            your Web3Forms account.
          </p>
          <div className="cms-settings-actions">
            <button className="action-primary" disabled={busy || !loaded}>
              Save email settings
            </button>
            <a
              className="action-text"
              href="https://app.web3forms.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Web3Forms
            </a>
          </div>
        </form>
      </section>
      <section className="cms-panel">
        <h3>Change your password</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(async () => {
              if (password !== confirmPassword)
                throw new Error("The new passwords do not match.");
              await api("password", "PUT", {
                currentPassword: current,
                newPassword: password,
              });
              setCurrent("");
              setPassword("");
              setConfirmPassword("");
              setNotice(
                "Password changed. Other signed-in sessions have been signed out.",
              );
            });
          }}
        >
          <div className="admin-fields">
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
          </div>
          <p className="admin-help">
            Use at least 12 characters. A few unrelated words make a password
            easier to remember.
          </p>
          <button className="action-primary" disabled={busy}>
            Change password
          </button>
        </form>
      </section>
    </div>
  );
}
