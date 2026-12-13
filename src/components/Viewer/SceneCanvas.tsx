import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Crosshair, Layers, RefreshCw } from 'lucide-react';
import { getVehicleById } from '../../data/vehicles/catalog';
import {
  registerGestureCursorElement,
  registerSceneController,
} from '../../gestures/gestureSceneBridge';
import { useViewerStore } from '../../store/useViewerStore';
import { SceneController } from '../../viewer/sceneController';

export const SceneCanvas: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const gestureCursorRef = useRef<HTMLDivElement | null>(null);

  const vehiclesCatalog = useViewerStore((s) => s.vehiclesCatalog);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const setLibraryOpen = useViewerStore((s) => s.setLibraryOpen);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const visualMode = useViewerStore((s) => s.visualMode);
  const exploded = useViewerStore((s) => s.exploded);
  const explodeIntensity = useViewerStore((s) => s.explodeIntensity);
  const isolated = useViewerStore((s) => s.isolated);
  const hiddenPartIds = useViewerStore((s) => s.hiddenPartIds);
  const cameraPreset = useViewerStore((s) => s.cameraPreset);
  const assemblyMode = useViewerStore((s) => s.assemblyMode);
  const assemblyStepIndex = useViewerStore((s) => s.assemblyStepIndex);
  const showAxes = useViewerStore((s) => s.showAxes);
  const cameraResetToken = useViewerStore((s) => s.cameraResetToken);
  const cameraPresetToken = useViewerStore((s) => s.cameraPresetToken);
  const focusPartToken = useViewerStore((s) => s.focusPartToken);
  const modelResetToken = useViewerStore((s) => s.modelResetToken);
  const modelLoading = useViewerStore((s) => s.modelLoading);
  const modelError = useViewerStore((s) => s.modelError);
  const modelReport = useViewerStore((s) => s.modelReport);
  const controlMode = useViewerStore((s) => s.controlMode);

  const selectPart = useViewerStore((s) => s.selectPart);
  const toggleAxes = useViewerStore((s) => s.toggleAxes);
  const setModelLoadingState = useViewerStore((s) => s.setModelLoadingState);

  const [coords, setCoords] = useState<[number, number, number]>([4.8, 3.1, 6.8]);
  const [loadRetryToken, setLoadRetryToken] = useState(0);

  const vehicle = getVehicleById(vehicleId, vehiclesCatalog);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new SceneController(el, vehicle, {
      onSelectPart: (partId) => selectPart(partId),
      onCameraHud: (nextCoords) => setCoords(nextCoords),
    });
    controllerRef.current = controller;
    registerSceneController(controller);
    registerGestureCursorElement(gestureCursorRef.current);

    return () => {
      registerGestureCursorElement(null);
      registerSceneController(null);
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;

    let cancelled = false;
    setModelLoadingState(true, null, null);

    controller
      .loadVehicle(vehicle)
      .then((report) => {
        if (!cancelled) {
          setModelLoadingState(false, null, report);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message =
            err instanceof Error ? err.message : 'Unable to load 3D model.';
          setModelLoadingState(false, message, null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [vehicle, loadRetryToken, setModelLoadingState]);

  useEffect(() => {
    controllerRef.current?.applyVisualOptions({
      visualMode,
      exploded,
      explodeIntensity,
      isolated,
      hiddenPartIds,
      selectedPartId,
      assemblyMode,
      assemblyStepIndex,
    });
  }, [
    visualMode,
    exploded,
    explodeIntensity,
    isolated,
    hiddenPartIds,
    selectedPartId,
    assemblyMode,
    assemblyStepIndex,
  ]);

  useEffect(() => {
    controllerRef.current?.resetCamera();
  }, [cameraResetToken]);

  useEffect(() => {
    if (cameraPresetToken > 0) {
      controllerRef.current?.setCameraPreset(cameraPreset);
    }
  }, [cameraPreset, cameraPresetToken]);

  useEffect(() => {
    if (focusPartToken > 0) {
      const partId = useViewerStore.getState().selectedPartId;
      controllerRef.current?.focusOnSelectedPart(partId);
    }
  }, [focusPartToken]);

  useEffect(() => {
    if (isolated) {
      const partId = useViewerStore.getState().selectedPartId;
      if (partId) {
        controllerRef.current?.focusOnSelectedPart(partId);
      }
    }
  }, [isolated]);

  useEffect(() => {
    controllerRef.current?.resetModel();
  }, [modelResetToken]);

  useEffect(() => {
    controllerRef.current?.setControlMode(controlMode);
  }, [controlMode]);

  return (
    <div className="canvas-frame">
      <div className="scene" ref={mountRef} aria-label="Interactive 3D vehicle canvas">
        <div className="scene-hint">
          <span className="live-dot" aria-hidden="true" /> INTERACTIVE 3D VIEW{' '}
          <span className="hint-sep">•</span> DRAG TO ORBIT{' '}
          <span className="hint-sep">•</span> SCROLL TO ZOOM{' '}
          <span className="hint-sep">•</span> CLICK PART TO INSPECT
        </div>

        {showAxes && (
          <div className="axis-label">
            X <b>FORWARD</b>
            <br />Y <b>UP</b>
            <br />Z <b>LATERAL</b>
          </div>
        )}
      </div>

      {modelLoading && (
        <div className="canvas-overlay" role="status" aria-live="polite">
          <div className="loader-spinner" />
          <span>LOADING 3D VEHICLE ASSEMBLY...</span>
        </div>
      )}

      {modelError && (
        <div className="canvas-overlay error" role="alert">
          <AlertTriangle size={22} />
          <p>{modelError}</p>
          <button
            type="button"
            className="tool-btn"
            onClick={() => setLoadRetryToken((t) => t + 1)}
          >
            <RefreshCw size={14} /> Retry Load
          </button>
        </div>
      )}

      {!vehicle.modelAvailable && !modelLoading && !modelError && (
        <div className="canvas-overlay" role="status">
          <AlertTriangle size={24} />
          <strong>
            {vehicle.make} {vehicle.model} — 3D Asset Unavailable
          </strong>
          <p style={{ maxWidth: 420, margin: 0, color: '#9ab9cb' }}>
            {vehicle.accuracyNote}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tool-btn active"
              onClick={() => setLibraryOpen(true)}
            >
              <Layers size={14} /> Open Vehicle Library
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setVehicleId('proto-street-bike-v1')}
            >
              Load Interactive Motorcycle
            </button>
          </div>
        </div>
      )}

      {modelReport?.isSingleFusedMesh && !modelError && (
        <div className="fused-warning" role="status">
          <AlertTriangle size={14} />
          <span>
            Single fused mesh detected — part-level selection & exploded offsets
            require Blender node separation.
          </span>
        </div>
      )}

      <div className="canvas-corner tl">
        FIG {vehicle.category === 'car' ? '02' : '01'} <span>/</span>{' '}
        {vehicle.category.toUpperCase()} ASSEMBLY
      </div>
      <div className="canvas-corner tr">
        SCALE <b>{vehicle.scaleLabel}</b>
      </div>
      <div className="canvas-corner bl">
        <span className="coord">X {coords[0].toFixed(1)}</span>
        <span className="coord">Y {coords[1].toFixed(1)}</span>
        <span className="coord">Z {coords[2].toFixed(1)}</span>
      </div>
      <div className="canvas-corner br">
        <button type="button" onClick={toggleAxes}>
          <Crosshair size={14} />
          {showAxes ? 'HIDE AXES' : 'SHOW AXES'}
        </button>
      </div>
      <div
        ref={gestureCursorRef}
        className="gesture-reticle"
        aria-hidden="true"
      />
    </div>
  );
};
