import { useEffect, useRef } from 'react';
import { TopBar } from './components/Header/TopBar';
import { ComponentTree } from './components/ComponentTree/ComponentTree';
import { SceneCanvas } from './components/Viewer/SceneCanvas';
import { BottomToolbar } from './components/Viewer/BottomToolbar';
import { PartInspector } from './components/Inspector/PartInspector';
import { GestureControlPanel } from './components/Gestures/GestureControlPanel';
import { VisionUploadModal } from './components/Modals/VisionUploadModal';
import { AuthSessionModal } from './components/Modals/AuthSessionModal';
import { AdminDashboardModal } from './components/Admin/AdminDashboardModal';
import { VehicleLibraryModal } from './components/Library/VehicleLibraryModal';
import { getVehicleById } from './data/vehicles/catalog';
import { useViewerStore } from './store/useViewerStore';

export function App() {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const vehiclesCatalog = useViewerStore((s) => s.vehiclesCatalog);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const gesturePanelOpen = useViewerStore((s) => s.gesturePanelOpen);
  const fetchVehiclesCatalog = useViewerStore((s) => s.fetchVehiclesCatalog);
  const setFullscreen = useViewerStore((s) => s.setFullscreen);
  const vehicle = getVehicleById(vehicleId, vehiclesCatalog);

  useEffect(() => {
    void fetchVehiclesCatalog();
  }, [fetchVehiclesCatalog]);

  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [setFullscreen]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && shellRef.current?.requestFullscreen) {
        await shellRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen API unavailable in headless/restricted contexts
    }
  };

  return (
    <div className="app-shell" ref={shellRef}>
      <TopBar />

      <main className={`workspace ${gesturePanelOpen ? 'with-gestures' : ''}`}>
        <ComponentTree />

        <section className="viewport-wrap" aria-label="3D blueprint viewport">
          <div className="viewport-toolbar">
            <div>
              <span className="eyebrow">HOLOGRAPHIC WORKSPACE</span>
              <h1>
                {vehicle.category === 'car' ? 'Car' : 'Motorcycle'}{' '}
                <span>Blueprint</span>
              </h1>
            </div>
            <div className="bottom-legend">
              <i className="legend-cyan" aria-hidden="true" /> SELECTED COMPONENT
              <i className="legend-muted" aria-hidden="true" /> STRUCTURE
            </div>
          </div>

          <SceneCanvas />
          <BottomToolbar onToggleFullscreen={() => void handleToggleFullscreen()} />
        </section>

        <PartInspector />
        <GestureControlPanel />
      </main>

      <footer className="statusbar">
        <div>
          <span className="status-light" aria-hidden="true" /> RENDER ENGINE{' '}
          <b>THREE.JS</b>
        </div>
        <div>
          SCENE OBJECTS <b>{vehicle.parts.length} GROUPS</b>
        </div>
        <div>
          DATA ACCURACY <b>{vehicle.accuracy.toUpperCase()}</b>
        </div>
        <div className="footer-right">
          VEHICLE X-RAY <span>·</span> BUILD 1.0.0
        </div>
      </footer>

      <VehicleLibraryModal />
      <VisionUploadModal />
      <AuthSessionModal />
      <AdminDashboardModal />
    </div>
  );
}

export default App;
