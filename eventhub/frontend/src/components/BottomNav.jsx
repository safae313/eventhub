import { NavLink } from "react-router-dom";

const items = [
  {
    label: "Home",
    to: "/",
    icon: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    label: "Search",
    to: "/events",
    icon: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  },
  {
    label: "Tickets",
    to: "/tickets",
    icon: <><path d="M4 6.5A2.5 2.5 0 0 0 4 11.5v1A2.5 2.5 0 0 0 4 17.5V19h16v-1.5a2.5 2.5 0 0 1 0-5v-1a2.5 2.5 0 0 1 0-5V5H4z" /><path d="M12 5v2m0 3v2m0 3v2" /></>,
  },
  {
    label: "Profile",
    to: "/profile",
    icon: <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Bottom navigation">
      {items.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          end={item.to === "/"}
          className={({ isActive }) => `bottom-nav-item${isActive ? " is-active" : ""}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            {item.icon}
          </svg>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
