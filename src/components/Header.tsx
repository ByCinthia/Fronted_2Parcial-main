import ClientLogoutButton from "../components/ClientLogoutButton";

export default function Header(/*...*/) {
  // ...existing code...
  return (
    <header className="header">
      {/* ...otros elementos del header... */}
      <div className="header-actions">
        <ClientLogoutButton redirectTo="/login" className="btn-sm" />
      </div>
    </header>
  );
}
// ...existing code...