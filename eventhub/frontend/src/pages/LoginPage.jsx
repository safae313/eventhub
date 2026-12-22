import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { token, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSignUp, setIsSignUp] = useState(false);
  const [role, setRole] = useState("attendee");
  const [error, setError] = useState("");

  if (token) return <Navigate to="/events" replace />;

  async function submit(formEvent) {
    formEvent.preventDefault();
    setError("");
    const form = new FormData(formEvent.currentTarget);
    try {
      const credentials = {
        email: form.get("email"),
        password: form.get("password"),
        role,
      };
      await (isSignUp ? register(credentials) : login(credentials));
      const requestedPath = location.state?.from?.pathname;
      navigate(requestedPath && requestedPath !== "/login" ? requestedPath : "/events", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Unable to sign in.");
    }
  }

  return (
    <section className="page auth-page">
      <div className="auth-card card">
        <p className="eyebrow">Welcome to EventHub</p>
        <h1>{isSignUp ? "Make room for wonder." : "Your next story awaits."}</h1>
        <p className="secondary-text">Sign in to save the moments you don't want to miss.</p>
        <form className="form-stack" onSubmit={submit}>
          <label className="field-label">
            Email address
            <input className="input" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
          </label>
          <label className="field-label">
            Password
            <input className="input" name="password" type="password" minLength={isSignUp ? 8 : undefined} autoComplete={isSignUp ? "new-password" : "current-password"} placeholder="Enter your password" required />
          </label>
          {isSignUp && <fieldset className="role-field">
            <legend>I am joining as</legend>
            <div className="role-segmented">
              {[
                ["attendee", "Attendee"],
                ["organizer", "Organizer"],
              ].map(([value, label]) => (
                <button
                  className={`role-option${role === value ? " is-selected" : ""}`}
                  key={value}
                  type="button"
                  aria-pressed={role === value}
                  onClick={() => setRole(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>}
          {error && <p className="form-message form-message--error" role="alert">{error}</p>}
          <button className="btn-primary btn-full" type="submit">{isSignUp ? "Create account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">
          {isSignUp ? "Already have an account?" : "New to EventHub?"}{" "}
          <button className="inline-link" type="button" onClick={() => { setError(""); setIsSignUp(!isSignUp); }}>
            {isSignUp ? "Sign in" : "Create account"}
          </button>
        </p>
        <Link className="auth-back-link" to="/">Back to the beginning</Link>
      </div>
    </section>
  );
}
