import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const roleDescriptions = {
  attendee: "Here for the moments that move you.",
  organizer: "Creating experiences worth remembering.",
  admin: "Keeping the EventHub community in good hands.",
};

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function signOut() {
    logout();
    navigate("/");
  }

  return (
    <section className="page profile-page">
      <p className="eyebrow">Your corner of EventHub</p>
      <h1>Your profile</h1>
      <article className="profile-card card">
        <div className="profile-avatar" aria-hidden="true">
          {(user.email || "E").slice(0, 1).toUpperCase()}
        </div>
        <div className="profile-identity">
          <h2>{user.email}</h2>
          <span className="role-badge">{user.role}</span>
          <p>{roleDescriptions[user.role] || "Welcome to EventHub."}</p>
        </div>
        <div className="profile-detail-row">
          <span>Email address</span><strong>{user.email}</strong>
        </div>
        <div className="profile-detail-row">
          <span>Account type</span><strong className="capitalize">{user.role}</strong>
        </div>
        <button className="btn-secondary btn-full" onClick={signOut}>Log out</button>
      </article>
    </section>
  );
}
