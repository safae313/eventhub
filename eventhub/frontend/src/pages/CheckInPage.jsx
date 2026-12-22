import { useState } from "react";
import api, { errorMessage } from "../api/client";

export default function CheckInPage() {
  const [qrCode, setQrCode] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function checkIn(event) {
    event.preventDefault();
    setResult(null);
    setError("");
    setSubmitting(true);
    try {
      const { data } = await api.post("/tickets/checkin", { qrCode: qrCode.trim() });
      setResult(data.ticket || data);
      setQrCode("");
    } catch (requestError) {
      const status = requestError.response?.status;
      const message = errorMessage(requestError, "Check-in failed.");
      setError(status === 409
        ? `Already checked in. ${message}`
        : status === 404
          ? `Ticket not found. ${message}`
          : message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page checkin-page">
      <div className="section-heading">
        <div><p className="eyebrow">At the door</p><h1>Check in a guest</h1></div>
        <span className="staff-mark">STAFF</span>
      </div>
      <div className="checkin-panel card">
        <div className="checkin-icon" aria-hidden="true">✓</div>
        <h2>Ready when you are</h2>
        <p className="secondary-text">Enter the code printed beneath the guest's ticket QR.</p>
        <form className="form-stack" onSubmit={checkIn}>
          <label className="field-label" htmlFor="qr-code">Ticket code</label>
          <input
            className="input qr-input"
            id="qr-code"
            value={qrCode}
            onChange={(event) => setQrCode(event.target.value)}
            placeholder="EVH-00000000-0000-0000-0000-000000000000"
            required
          />
          {error && <div className="form-message form-message--error" role="alert">{error}</div>}
          {result && (
            <div className="form-message form-message--success" role="status">
              <strong>Check-in complete · {String(result.status || "USED").toUpperCase()}</strong>
              <span>Ticket {result.id || result.ticketId || "verified"} is ready to go.</span>
            </div>
          )}
          <button className="btn-primary btn-full" type="submit" disabled={submitting || !qrCode.trim()}>
            {submitting ? "Checking..." : "Check in"}
          </button>
        </form>
      </div>
    </section>
  );
}
