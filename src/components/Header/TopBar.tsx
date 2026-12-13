import React from 'react';
import { Bike, Camera, Hand, Layers, RotateCcw, ShieldCheck, UserCheck, User } from 'lucide-react';
import { getVehicleById } from '../../data/vehicles/catalog';
import { useViewerStore } from '../../store/useViewerStore';

export const TopBar: React.FC = () => {
  const vehiclesCatalog = useViewerStore((s) => s.vehiclesCatalog);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const currentUser = useViewerStore((s) => s.currentUser);
  const gesturePanelOpen = useViewerStore((s) => s.gesturePanelOpen);
  const libraryOpen = useViewerStore((s) => s.libraryOpen);
  const resetCamera = useViewerStore((s) => s.resetCamera);
  const setVisionModalOpen = useViewerStore((s) => s.setVisionModalOpen);
  const setAuthModalOpen = useViewerStore((s) => s.setAuthModalOpen);
  const setAdminModalOpen = useViewerStore((s) => s.setAdminModalOpen);
  const adminModalOpen = useViewerStore((s) => s.adminModalOpen);
  const setGesturePanelOpen = useViewerStore((s) => s.setGesturePanelOpen);
  const setLibraryOpen = useViewerStore((s) => s.setLibraryOpen);

  const vehicle = getVehicleById(vehicleId, vehiclesCatalog);

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-icon" aria-hidden="true">
          <Bike size={19} />
        </div>
        <div>
          <strong>
            VEHICLE <span>X-RAY</span>
          </strong>
          <small>3D BLUEPRINT ENGINEERING LAB</small>
        </div>
      </div>

      <div className="project-meta">
        <span className="status-pill">
          <i aria-hidden="true" /> SYSTEM ONLINE
        </span>
        <span className="model-name">{vehicle.displayName}</span>
        <span
          className={`accuracy-badge ${
            vehicle.accuracy === 'verified' ? 'verified' : 'illustrative'
          }`}
        >
          {vehicle.accuracy.toUpperCase()}
        </span>
      </div>

      <div className="top-actions">
        <button
          type="button"
          className={`action-chip ${libraryOpen ? 'active' : ''}`}
          aria-pressed={libraryOpen}
          onClick={() => setLibraryOpen(!libraryOpen)}
          aria-label="Open vehicle library"
        >
          <Layers size={14} />
          <span>Library</span>
        </button>
        <button
          type="button"
          className={`action-chip ${gesturePanelOpen ? 'active' : ''}`}
          aria-pressed={gesturePanelOpen}
          onClick={() => setGesturePanelOpen(!gesturePanelOpen)}
          aria-label="Toggle hand gesture controls"
        >
          <Hand size={14} />
          <span>Gestures</span>
        </button>
        <button
          type="button"
          className="action-chip"
          onClick={() => setVisionModalOpen(true)}
          aria-label="Upload vehicle photo for analysis"
        >
          <Camera size={14} />
          <span>Photo Scan</span>
        </button>
        <button
          type="button"
          className={`action-chip ${adminModalOpen ? 'active' : ''}`}
          aria-pressed={adminModalOpen}
          onClick={() => setAdminModalOpen(true)}
          aria-label="Open admin vehicle upload studio"
        >
          <ShieldCheck size={14} />
          <span>Admin</span>
        </button>
        <button
          type="button"
          className="action-chip"
          onClick={() => setAuthModalOpen(true)}
          aria-label="Account and saved sessions"
        >
          {currentUser ? <UserCheck size={14} /> : <User size={14} />}
          <span>{currentUser ? currentUser.username : 'Sign In'}</span>
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Reset camera"
          aria-label="Reset camera"
          onClick={resetCamera}
        >
          <RotateCcw size={16} />
        </button>
      </div>
    </header>
  );
};
