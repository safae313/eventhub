import { QRCodeSVG } from "qrcode.react";
import { formatDate } from "../data";

function downloadQr(ticket) {
  const svg = document.getElementById(`ticket-qr-${ticket.id}`);
  if (!svg) return;
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `eventhub-ticket-${String(ticket.id).slice(0, 8)}.svg`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function TicketCard({ ticket }) {
  return (
    <article className="ticket card">
      <div className="ticket-image img-overlay">
        <img
          src={ticket.image}
          alt={`${ticket.eventTitle} event artwork`}
          loading="lazy"
        />
        <span className="ticket-image-category">{ticket.category || "EventHub"}</span>
      </div>
      <div className="ticket-content">
        <div className="ticket-card-heading">
          <div>
            <p className="eyebrow">Your ticket</p>
            <h2>{ticket.eventTitle || "EventHub experience"}</h2>
          </div>
          <span className="ticket-status">{String(ticket.status || "issued").toUpperCase()}</span>
        </div>
        <div className="ticket-details">
          <span><strong>Date</strong>{formatDate(ticket.date)}</span>
          <span><strong>Attendee</strong>{ticket.attendee || "EventHub guest"}</span>
        </div>
        <div className="ticket-qr">
          <QRCodeSVG
            id={`ticket-qr-${ticket.id}`}
            value={ticket.qrCode || ticket.code || ticket.id}
            size={150}
            level="M"
            bgColor="#FFFFFF"
            fgColor="#1E1B2E"
            title={`Ticket QR code for ${ticket.eventTitle}`}
          />
          <code>{ticket.qrCode || ticket.code || ticket.id}</code>
        </div>
        <button className="btn-secondary btn-full" onClick={() => downloadQr(ticket)}>
          Download QR
        </button>
      </div>
    </article>
  );
}
