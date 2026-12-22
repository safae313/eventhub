import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { token, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const staffRole = user?.role === "organizer" || user?.role === "admin";

  function signOut() {
    logout();
    navigate("/");
  }

  return (
    <header className={`navbar${location.pathname === "/" ? " navbar--hero" : ""}`}>
      <Link className="brand" to="/" aria-label="EventHub home">
        <span className="brand-mark">E</span>
        <span>EventHub</span>
      </Link>
      <nav className="navbar-links" aria-label="Main navigation">
        {token && <Link to="/events">Discover</Link>}
        {token && <Link to="/orders">Orders</Link>}
        {token && <Link to="/notifications">Alerts</Link>}
        {staffRole && <Link to="/dashboard">Dashboard</Link>}
        {staffRole && <Link to="/checkin">Check-in</Link>}
        {user?.role === "admin" && <Link to="/admin">Admin</Link>}
        {token ? (
          <div className="navbar-user">
            <span className="role-badge">{user.role}</span>
            <button className="text-button" onClick={signOut}>Log out</button>
          </div>
        ) : (
          <Link className="navbar-login" to="/login">Sign in</Link>
        )}
      </nav>
    </header>
  );
}
