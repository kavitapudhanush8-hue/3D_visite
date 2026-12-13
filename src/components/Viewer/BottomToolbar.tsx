import React from 'react';
import {
  Box,
  Camera,
  Eye,
  Focus,
  Layers,
  Maximize2,
  Minimize2,
  Move3D,
  RefreshCw,
  RotateCcw,
  Scan,
  Wrench,
} from 'lucide-react';
import { CameraPreset } from '../../types/vehicle';
import { useViewerStore } from '../../store/useViewerStore';

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: 'Iso' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

interface BottomToolbarProps {
  onToggleFullscreen: () => void;
}

export const BottomToolbar: React.FC<BottomToolbarProps> = ({
  onToggleFullscreen,
}) => {
  const visualMode = useViewerStore((s) => s.visualMode);
  const exploded = useViewerStore((s) => s.exploded);
  const explodeIntensity = useViewerStore((s) => s.explodeIntensity);
  const isolated = useViewerStore((s) => s.isolated);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const cameraPreset = useViewerStore((s) => s.cameraPreset);
  const assemblyMode = useViewerStore((s) => s.assemblyMode);
  const isFullscreen = useViewerStore((s) => s.isFullscreen);

  const setVisualMode = useViewerStore((s) => s.setVisualMode);
  const toggleXRay = useViewerStore((s) => s.toggleXRay);
  const toggleBlueprint = useViewerStore((s) => s.toggleBlueprint);
  const toggleExploded = useViewerStore((s) => s.toggleExploded);
  const setExplodeIntensity = useViewerStore((s) => s.setExplodeIntensity);
  const toggleIsolate = useViewerStore((s) => s.toggleIsolate);
  const setCameraPreset = useViewerStore((s) => s.setCameraPreset);
  const toggleAssemblyMode = useViewerStore((s) => s.toggleAssemblyMode);
  const resetCamera = useViewerStore((s) => s.resetCamera);
  const resetModel = useViewerStore((s) => s.resetModel);

  return (
    <div className="bottom-toolbar" role="toolbar" aria-label="3D viewer controls">
      <div className="toolbar-group">
        <button
          type="button"
          className={`tool-btn ${visualMode === 'normal' && !exploded && !assemblyMode ? 'active' : ''}`}
          aria-pressed={visualMode === 'normal' && !exploded && !assemblyMode}
          onClick={() => {
            setVisualMode('normal');
            if (assemblyMode) toggleAssemblyMode();
            if (exploded) toggleExploded();
          }}
        >
          <Box size={14} />
          <span>Normal</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${visualMode === 'xray' ? 'active' : ''}`}
          aria-pressed={visualMode === 'xray'}
          onClick={toggleXRay}
        >
          <Eye size={14} />
          <span>X-Ray</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${exploded ? 'active' : ''}`}
          aria-pressed={exploded}
          onClick={toggleExploded}
        >
          <Move3D size={14} />
          <span>Explode</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${visualMode === 'blueprint' ? 'active' : ''}`}
          aria-pressed={visualMode === 'blueprint'}
          onClick={toggleBlueprint}
        >
          <Scan size={14} />
          <span>Blueprint</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${isolated ? 'active' : ''}`}
          aria-pressed={isolated}
          disabled={!selectedPartId && !isolated}
          onClick={toggleIsolate}
          title="Isolate and focus selected component"
        >
          <Focus size={14} />
          <span>Isolate</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${assemblyMode ? 'active' : ''}`}
          aria-pressed={assemblyMode}
          onClick={toggleAssemblyMode}
        >
          <Wrench size={14} />
          <span>Assembly</span>
        </button>
      </div>

      <div className="toolbar-group explode-slider-wrap">
        <label htmlFor="explode-intensity-slider" className="slider-label">
          SPLIT
        </label>
        <input
          id="explode-intensity-slider"
          type="range"
          min={0}
          max={100}
          step={5}
          value={explodeIntensity}
          aria-label="Explosion intensity"
          onChange={(e) => setExplodeIntensity(Number(e.target.value))}
        />
        <span className="slider-pct">{explodeIntensity}%</span>
      </div>

      <div className="toolbar-group preset-group" aria-label="Camera presets">
        <span className="preset-icon" aria-hidden="true">
          <Camera size={13} />
        </span>
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`tool-btn compact ${cameraPreset === preset.id ? 'active' : ''}`}
            aria-pressed={cameraPreset === preset.id}
            onClick={() => setCameraPreset(preset.id)}
          >
            <span>{preset.label}</span>
          </button>
        ))}
      </div>

      <div className="toolbar-group">
        <button
          type="button"
          className="tool-btn"
          onClick={resetCamera}
          title="Reset camera view"
        >
          <RotateCcw size={14} />
          <span>Reset Cam</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={resetModel}
          title="Reset model modes and transforms"
        >
          <RefreshCw size={14} />
          <span>Reset Model</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          aria-pressed={isFullscreen}
          onClick={onToggleFullscreen}
          title="Toggle fullscreen workspace"
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
        </button>
      </div>

      <div className="mode-info">
        <span className="mode-icon" aria-hidden="true">
          <Layers size={14} />
        </span>
        <span>
          {isolated
            ? 'COMPONENT ISOLATION'
            : assemblyMode
              ? 'GUIDED ASSEMBLY'
              : exploded
                ? 'EXPLODED VIEW'
                : visualMode === 'xray'
                  ? 'X-RAY INSPECTION'
                  : visualMode === 'blueprint'
                    ? 'BLUEPRINT WIREFRAME'
                    : 'ASSEMBLED VIEW'}
        </span>
      </div>
    </div>
  );
};
