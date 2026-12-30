import type { User } from "../types";

export function AccountSettings({ user }: { user: User }) {
  return (
    <div style={{ maxWidth: 560 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Account Settings</h1>
          <p className="page-subtitle">Authenticated Google account details</p>
        </div>
      </div>

      <div className="card">
        <div className="form-group">
          <label>Name</label>
          <input className="input" value={user.name} readOnly />
        </div>
        <div className="form-group">
          <label>Google Email</label>
          <input className="input" value={user.email} readOnly />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Account Role</label>
          <input className="input" value={user.role.toUpperCase()} readOnly />
        </div>
      </div>
    </div>
  );
}