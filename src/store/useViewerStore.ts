import { create } from 'zustand';
import { getVehicleById, VEHICLE_CATALOG } from '../data/vehicles/catalog';
import {
  clearSessionCalibration,
  loadSessionCalibration,
  saveSessionCalibration,
} from '../gestures/GestureCalibration';
import { ControlMode, GestureCalibrationData } from '../gestures/types';
import { apiClient, mapApiVehicleToDefinition } from '../services/apiClient';
import {
  CameraPreset,
  ModelLoadReport,
  VehicleDefinition,
  VisualMode,
} from '../types/vehicle';

const RECENT_VEHICLES_KEY = 'vehicle_xray_recent_v1';

function loadRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_VEHICLES_KEY);
    if (!raw) return [VEHICLE_CATALOG[0].id];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [VEHICLE_CATALOG[0].id];
  } catch {
    return [VEHICLE_CATALOG[0].id];
  }
}

function saveRecentIds(ids: string[]): void {
  try {
    localStorage.setItem(RECENT_VEHICLES_KEY, JSON.stringify(ids.slice(0, 6)));
  } catch {
    // ignore storage errors
  }
}

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  role?: string;
}

export interface ViewerState {
  vehiclesCatalog: VehicleDefinition[];
  catalogLoading: boolean;
  catalogSource: 'api' | 'fallback';
  catalogError: string | null;
  recentlyViewedIds: string[];
  compareVehicleIds: string[];
  libraryOpen: boolean;

  vehicleId: string;
  selectedPartId: string | null;
  visualMode: VisualMode;
  exploded: boolean;
  explodeIntensity: number;
  isolated: boolean;
  hiddenPartIds: string[];
  assemblyMode: boolean;
  assemblyStepIndex: number;
  showAxes: boolean;
  searchQuery: string;
  openGroups: string[];
  cameraPreset: CameraPreset;
  cameraPresetToken: number;
  focusPartToken: number;
  cameraResetToken: number;
  modelResetToken: number;
  isFullscreen: boolean;
  modelLoading: boolean;
  modelError: string | null;
  modelReport: ModelLoadReport | null;
  activeRightTab: 'inspector' | 'assistant' | 'specs';
  visionModalOpen: boolean;
  authModalOpen: boolean;
  adminModalOpen: boolean;
  gesturePanelOpen: boolean;
  controlMode: ControlMode;
  gestureCalibration: GestureCalibrationData;
  currentUser: AuthUser | null;
  authToken: string | null;

  fetchVehiclesCatalog: () => Promise<void>;
  setVehicleId: (vehicleId: string) => void;
  setLibraryOpen: (open: boolean) => void;
  toggleCompareVehicle: (vehicleId: string) => void;
  clearCompareVehicles: () => void;

  selectPart: (partId: string | null) => void;
  setVisualMode: (mode: VisualMode) => void;
  toggleXRay: () => void;
  toggleBlueprint: () => void;
  toggleExploded: () => void;
  setExplodeIntensity: (intensity: number) => void;
  toggleIsolate: () => void;
  togglePartVisibility: (partId: string) => void;
  showAllParts: () => void;
  toggleAssemblyMode: () => void;
  setAssemblyStepIndex: (index: number) => void;
  nextAssemblyStep: () => void;
  prevAssemblyStep: () => void;
  toggleAxes: () => void;
  setSearchQuery: (query: string) => void;
  toggleGroup: (group: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  focusSelectedPart: () => void;
  resetCamera: () => void;
  resetModel: () => void;
  setFullscreen: (value: boolean) => void;
  setModelLoadingState: (
    loading: boolean,
    error?: string | null,
    report?: ModelLoadReport | null
  ) => void;
  setActiveRightTab: (tab: 'inspector' | 'assistant' | 'specs') => void;
  setVisionModalOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setAdminModalOpen: (open: boolean) => void;
  setGesturePanelOpen: (open: boolean) => void;
  upsertVehicleInCatalog: (vehicle: VehicleDefinition) => void;
  removeVehicleFromCatalog: (vehicleId: string) => void;
  setControlMode: (mode: ControlMode) => void;
  updateGestureCalibration: (partial: Partial<GestureCalibrationData>) => void;
  resetGestureCalibration: () => void;
  setAuth: (user: AuthUser | null, token: string | null) => void;
}

const initialVehicle = VEHICLE_CATALOG[0];
const initialGroups = Array.from(new Set(initialVehicle.parts.map((p) => p.group)));

export const useViewerStore = create<ViewerState>((set, get) => ({
  vehiclesCatalog: VEHICLE_CATALOG,
  catalogLoading: false,
  catalogSource: 'fallback',
  catalogError: null,
  recentlyViewedIds: loadRecentIds(),
  compareVehicleIds: [],
  libraryOpen: false,

  vehicleId: initialVehicle.id,
  selectedPartId: 'engine',
  visualMode: 'normal',
  exploded: false,
  explodeIntensity: 0,
  isolated: false,
  hiddenPartIds: [],
  assemblyMode: false,
  assemblyStepIndex: 0,
  showAxes: true,
  searchQuery: '',
  openGroups: initialGroups,
  cameraPreset: 'iso',
  cameraPresetToken: 0,
  focusPartToken: 0,
  cameraResetToken: 0,
  modelResetToken: 0,
  isFullscreen: false,
  modelLoading: false,
  modelError: null,
  modelReport: null,
  activeRightTab: 'inspector',
  visionModalOpen: false,
  authModalOpen: false,
  adminModalOpen: false,
  gesturePanelOpen: false,
  controlMode: 'hybrid',
  gestureCalibration: loadSessionCalibration(),
  currentUser: null,
  authToken: null,

  fetchVehiclesCatalog: async () => {
    set({ catalogLoading: true, catalogError: null });
    try {
      const resp = await apiClient.listVehicles({ limit: 100 });
      const mapped = resp.items.map((item) => mapApiVehicleToDefinition(item));
      if (mapped.length > 0) {
        set({
          vehiclesCatalog: mapped,
          catalogLoading: false,
          catalogSource: 'api',
          catalogError: null,
        });
      } else {
        set({ catalogLoading: false, catalogSource: 'api' });
      }
    } catch (err: unknown) {
      set({
        catalogLoading: false,
        catalogSource: 'fallback',
        catalogError:
          err instanceof Error
            ? err.message
            : 'Backend vehicle catalog unavailable; using local prototypes.',
      });
    }
  },

  setVehicleId: (vehicleId) => {
    const catalog = get().vehiclesCatalog;
    const vehicle = getVehicleById(vehicleId, catalog);
    const groups = Array.from(new Set(vehicle.parts.map((p) => p.group)));
    const defaultPart =
      vehicle.parts.find((p) => p.kind === 'engine')?.id ??
      vehicle.parts[0]?.id ??
      null;

    const nextRecent = [
      vehicle.id,
      ...get().recentlyViewedIds.filter((id) => id !== vehicle.id),
    ].slice(0, 6);
    saveRecentIds(nextRecent);

    set({
      vehicleId: vehicle.id,
      selectedPartId: defaultPart,
      openGroups: groups,
      searchQuery: '',
      exploded: false,
      explodeIntensity: 0,
      isolated: false,
      hiddenPartIds: [],
      visualMode: 'normal',
      assemblyMode: false,
      assemblyStepIndex: 0,
      cameraPreset: 'iso',
      modelError: null,
      recentlyViewedIds: nextRecent,
      libraryOpen: false,
      modelResetToken: get().modelResetToken + 1,
      cameraResetToken: get().cameraResetToken + 1,
    });

    Promise.all([
      apiClient.getVehicle(vehicle.id),
      apiClient.getVehicleParts(vehicle.id),
    ])
      .then(([apiVehicle, apiPartsResp]) => {
        const hydrated = mapApiVehicleToDefinition(apiVehicle, apiPartsResp.items);
        set((state) => {
          const updatedCatalog = state.vehiclesCatalog.map((v) =>
            v.id === hydrated.id ? hydrated : v
          );
          const isStillSelected = state.vehicleId === hydrated.id;
          const hydratedGroups = Array.from(
            new Set(hydrated.parts.map((p) => p.group))
          );
          const nextSelectedPart =
            isStillSelected &&
            hydrated.parts.some((p) => p.id === state.selectedPartId)
              ? state.selectedPartId
              : hydrated.parts.find((p) => p.kind === 'engine')?.id ??
                hydrated.parts[0]?.id ??
                null;
          return {
            vehiclesCatalog: updatedCatalog,
            catalogSource: 'api',
            ...(isStillSelected
              ? {
                  openGroups: hydratedGroups,
                  selectedPartId: nextSelectedPart,
                }
              : {}),
          };
        });
      })
      .catch(() => {
        // Retain local fallback metadata when backend is offline
      });
  },

  setLibraryOpen: (open) => set({ libraryOpen: open }),

  toggleCompareVehicle: (vehicleId) =>
    set((state) => {
      if (state.compareVehicleIds.includes(vehicleId)) {
        return {
          compareVehicleIds: state.compareVehicleIds.filter((id) => id !== vehicleId),
        };
      }
      const next = [...state.compareVehicleIds, vehicleId];
      return {
        compareVehicleIds: next.length > 2 ? next.slice(next.length - 2) : next,
      };
    }),

  clearCompareVehicles: () => set({ compareVehicleIds: [] }),

  selectPart: (partId) => set({ selectedPartId: partId }),

  setVisualMode: (mode) => set({ visualMode: mode }),

  toggleXRay: () =>
    set((state) => ({
      visualMode: state.visualMode === 'xray' ? 'normal' : 'xray',
    })),

  toggleBlueprint: () =>
    set((state) => ({
      visualMode: state.visualMode === 'blueprint' ? 'normal' : 'blueprint',
    })),

  toggleExploded: () =>
    set((state) => {
      const nextExploded = !state.exploded;
      return {
        exploded: nextExploded,
        explodeIntensity: nextExploded ? 100 : 0,
      };
    }),

  setExplodeIntensity: (intensity) => {
    const clamped = Math.max(0, Math.min(100, Math.round(intensity)));
    set({
      explodeIntensity: clamped,
      exploded: clamped > 0,
    });
  },

  toggleIsolate: () =>
    set((state) => {
      const nextIsolated = !state.isolated;
      return {
        isolated: nextIsolated,
        focusPartToken: nextIsolated ? state.focusPartToken + 1 : state.focusPartToken,
      };
    }),

  togglePartVisibility: (partId) =>
    set((state) => ({
      hiddenPartIds: state.hiddenPartIds.includes(partId)
        ? state.hiddenPartIds.filter((id) => id !== partId)
        : [...state.hiddenPartIds, partId],
    })),

  showAllParts: () => set({ hiddenPartIds: [], isolated: false }),

  toggleAssemblyMode: () => {
    const state = get();
    const vehicle = getVehicleById(state.vehicleId, state.vehiclesCatalog);
    const nextMode = !state.assemblyMode;
    const firstStep = vehicle.assemblySequence[0];
    set({
      assemblyMode: nextMode,
      assemblyStepIndex: 0,
      exploded: nextMode ? false : state.exploded,
      explodeIntensity: nextMode ? 0 : state.explodeIntensity,
      isolated: false,
      selectedPartId: nextMode && firstStep ? firstStep.partId : state.selectedPartId,
    });
  },

  setAssemblyStepIndex: (index) => {
    const state = get();
    const vehicle = getVehicleById(state.vehicleId, state.vehiclesCatalog);
    const maxIndex = Math.max(0, vehicle.assemblySequence.length - 1);
    const clamped = Math.max(0, Math.min(index, maxIndex));
    const step = vehicle.assemblySequence[clamped];
    set({
      assemblyStepIndex: clamped,
      selectedPartId: step ? step.partId : state.selectedPartId,
    });
  },

  nextAssemblyStep: () => {
    const state = get();
    get().setAssemblyStepIndex(state.assemblyStepIndex + 1);
  },

  prevAssemblyStep: () => {
    const state = get();
    get().setAssemblyStepIndex(state.assemblyStepIndex - 1);
  },

  toggleAxes: () => set((state) => ({ showAxes: !state.showAxes })),

  setSearchQuery: (query) => set({ searchQuery: query }),

  toggleGroup: (group) =>
    set((state) => ({
      openGroups: state.openGroups.includes(group)
        ? state.openGroups.filter((g) => g !== group)
        : [...state.openGroups, group],
    })),

  setCameraPreset: (preset) =>
    set((state) => ({
      cameraPreset: preset,
      cameraPresetToken: state.cameraPresetToken + 1,
    })),

  focusSelectedPart: () =>
    set((state) => ({ focusPartToken: state.focusPartToken + 1 })),

  resetCamera: () =>
    set((state) => ({
      cameraPreset: 'iso',
      cameraResetToken: state.cameraResetToken + 1,
    })),

  resetModel: () =>
    set((state) => ({
      visualMode: 'normal',
      exploded: false,
      explodeIntensity: 0,
      isolated: false,
      hiddenPartIds: [],
      assemblyMode: false,
      assemblyStepIndex: 0,
      modelResetToken: state.modelResetToken + 1,
    })),

  setFullscreen: (value) => set({ isFullscreen: value }),

  setModelLoadingState: (loading, error = null, report = null) =>
    set({
      modelLoading: loading,
      modelError: error,
      modelReport: report,
    }),

  setActiveRightTab: (tab) => set({ activeRightTab: tab }),
  setVisionModalOpen: (open) => set({ visionModalOpen: open }),
  setAuthModalOpen: (open) => set({ authModalOpen: open }),
  setAdminModalOpen: (open) => set({ adminModalOpen: open }),
  setGesturePanelOpen: (open) => set({ gesturePanelOpen: open }),
  upsertVehicleInCatalog: (vehicle) =>
    set((state) => {
      const exists = state.vehiclesCatalog.some((v) => v.id === vehicle.id);
      return {
        vehiclesCatalog: exists
          ? state.vehiclesCatalog.map((v) => (v.id === vehicle.id ? vehicle : v))
          : [...state.vehiclesCatalog, vehicle],
      };
    }),
  removeVehicleFromCatalog: (id) =>
    set((state) => ({
      vehiclesCatalog: state.vehiclesCatalog.filter((v) => v.id !== id),
    })),
  setControlMode: (mode) => set({ controlMode: mode }),
  updateGestureCalibration: (partial) =>
    set((state) => {
      const next = { ...state.gestureCalibration, ...partial };
      saveSessionCalibration(next);
      return { gestureCalibration: next };
    }),
  resetGestureCalibration: () =>
    set({ gestureCalibration: clearSessionCalibration() }),
  setAuth: (user, token) => set({ currentUser: user, authToken: token }),
}));
