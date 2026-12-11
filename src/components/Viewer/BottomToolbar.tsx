import React from 'react';
import {
  Box,
  Eye,
  Layers,
  Maximize2,
  Minimize2,
  Move3D,
  RefreshCw,
  RotateCcw,
  Scan,
  Wrench,
} from 'lucide-react';
import { useViewerStore } from '../../store/useViewerStore';

interface BottomToolbarProps {
  onToggleFullscreen: () => void;
}

export const BottomToolbar: React.FC<BottomToolbarProps> = ({
  onToggleFullscreen,
}) => {
  const visualMode = useViewerStore((s) => s.visualMode);
  const exploded = useViewerStore((s) => s.exploded);
  const assemblyMode = useViewerStore((s) => s.assemblyMode);
  const isFullscreen = useViewerStore((s) => s.isFullscreen);

  const setVisualMode = useViewerStore((s) => s.setVisualMode);
  const toggleXRay = useViewerStore((s) => s.toggleXRay);
  const toggleBlueprint = useViewerStore((s) => s.toggleBlueprint);
  const toggleExploded = useViewerStore((s) => s.toggleExploded);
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
          className={`tool-btn ${assemblyMode ? 'active' : ''}`}
          aria-pressed={assemblyMode}
          onClick={toggleAssemblyMode}
        >
          <Wrench size={14} />
          <span>Assembly</span>
        </button>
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
          {assemblyMode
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
