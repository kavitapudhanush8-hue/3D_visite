import React, { useEffect, useState } from 'react';
import { BookmarkPlus, LogOut, Trash2, UserCheck, X } from 'lucide-react';
import { apiClient, InspectionSessionRecord } from '../../services/apiClient';
import { useViewerStore } from '../../store/useViewerStore';

export const AuthSessionModal: React.FC = () => {
  const open = useViewerStore((s) => s.authModalOpen);
  const setOpen = useViewerStore((s) => s.setAuthModalOpen);
  const currentUser = useViewerStore((s) => s.currentUser);
  const authToken = useViewerStore((s) => s.authToken);
  const setAuth = useViewerStore((s) => s.setAuth);

  const vehicleId = useViewerStore((s) => s.vehicleId);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const visualMode = useViewerStore((s) => s.visualMode);
  const exploded = useViewerStore((s) => s.exploded);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const selectPart = useViewerStore((s) => s.selectPart);
  const setVisualMode = useViewerStore((s) => s.setVisualMode);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [sessions, setSessions] = useState<InspectionSessionRecord[]>([]);
  const [sessionTitle, setSessionTitle] = useState('');

  useEffect(() => {
    if (open && authToken) {
      apiClient
        .listSessions(authToken)
        .then((res) => setSessions(res.items))
        .catch((err: unknown) => {
          setSessions([]);
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('revoked') || msg.toLowerCase().includes('401') || msg.toLowerCase().includes('token')) {
            setAuth(null, null);
            setError('Session expired or revoked. Please sign in again.');
          }
        });
    }
  }, [open, authToken, setAuth]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp =
        mode === 'register'
          ? await apiClient.register(email, username, password)
          : await apiClient.login(email, password);
      setAuth(resp.user, resp.access_token);
      setPassword('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await apiClient.logout(authToken);
      } catch {
        // clear local session regardless
      }
    }
    setAuth(null, null);
    setSessions([]);
    setMode('login');
    setPassword('');
    setSessionTitle('');
    setError(null);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !sessionTitle.trim()) return;
    try {
      const created = await apiClient.createSession(authToken, {
        title: sessionTitle.trim(),
        vehicle_id: vehicleId,
        selected_part_id: selectedPartId,
        visual_mode: visualMode,
        exploded,
        notes: '',
      });
      setSessions((prev) => [created, ...prev]);
      setSessionTitle('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save session.');
    }
  };

  const handleLoadSession = (s: InspectionSessionRecord) => {
    setVehicleId(s.vehicle_id);
    if (s.selected_part_id) selectPart(s.selected_part_id);
    if (s.visual_mode === 'xray' || s.visual_mode === 'blueprint') {
      setVisualMode(s.visual_mode);
    } else {
      setVisualMode('normal');
    }
    setOpen(false);
  };

  const handleDeleteSession = async (id: number) => {
    if (!authToken) return;
    try {
      await apiClient.deleteSession(authToken, id);
      setSessions((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title-row">
            <UserCheck size={18} />
            <h3 id="auth-modal-title">
              {currentUser ? `Workspace: ${currentUser.username}` : 'Engineer Sign In'}
            </h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close account dialog"
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="assistant-error" role="alert">
            {error}
          </div>
        )}

        {!currentUser ? (
          <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="tab-switch">
              <button
                type="button"
                className={`tab-pill ${mode === 'login' ? 'active' : ''}`}
                onClick={() => setMode('login')}
              >
                Login
              </button>
              <button
                type="button"
                className={`tab-pill ${mode === 'register' ? 'active' : ''}`}
                onClick={() => setMode('register')}
              >
                Register
              </button>
            </div>

            <label>
              <span>Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@example.com"
              />
            </label>

            {mode === 'register' && (
              <label>
                <span>Username</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="tony_stark"
                />
              </label>
            )}

            <label>
              <span>Password (min 8 chars)</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="tool-btn active"
              disabled={loading}
            >
              {loading
                ? 'Authenticating...'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="session-manager">
            <form
              className="assistant-form"
              onSubmit={(e) => void handleSaveSession(e)}
            >
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Save current inspection snapshot..."
                maxLength={80}
              />
              <button type="submit" disabled={!sessionTitle.trim()}>
                <BookmarkPlus size={15} />
              </button>
            </form>

            <ul className="session-list">
              {sessions.length === 0 ? (
                <li className="muted-copy">No saved inspection sessions yet.</li>
              ) : (
                sessions.map((s) => (
                  <li key={s.id} className="session-row">
                    <button
                      type="button"
                      className="session-load-btn"
                      onClick={() => handleLoadSession(s)}
                    >
                      <strong>{s.title}</strong>
                      <small>
                        {s.vehicle_id} · {s.visual_mode.toUpperCase()}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${s.title}`}
                      onClick={() => void handleDeleteSession(s.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))
              )}
            </ul>

            <button
              type="button"
              className="tool-btn"
              onClick={() => void handleLogout()}
            >
              <LogOut size={14} /> Log out
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
