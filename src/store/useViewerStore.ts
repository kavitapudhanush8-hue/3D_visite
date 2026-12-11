import { create } from 'zustand';
import { getVehicleById, VEHICLE_CATALOG } from '../data/vehicles/catalog';
import {
  clearSessionCalibration,
  loadSessionCalibration,
  saveSessionCalibration,
} from '../gestures/GestureCalibration';
import { ControlMode, GestureCalibrationData } from '../gestures/types';
import { ModelLoadReport, VisualMode } from '../types/vehicle';

export interface AuthUser {
  id: number;
  email: string;
  username: string;
}

export interface ViewerState {
  vehicleId: string;
  selectedPartId: string | null;
  visualMode: VisualMode;
  exploded: boolean;
  assemblyMode: boolean;
  assemblyStepIndex: number;
  showAxes: boolean;
  searchQuery: string;
  openGroups: string[];
  cameraResetToken: number;
  modelResetToken: number;
  isFullscreen: boolean;
  modelLoading: boolean;
  modelError: string | null;
  modelReport: ModelLoadReport | null;
  activeRightTab: 'inspector' | 'assistant';
  visionModalOpen: boolean;
  authModalOpen: boolean;
  gesturePanelOpen: boolean;
  controlMode: ControlMode;
  gestureCalibration: GestureCalibrationData;
  currentUser: AuthUser | null;
  authToken: string | null;

  setVehicleId: (vehicleId: string) => void;
  selectPart: (partId: string | null) => void;
  setVisualMode: (mode: VisualMode) => void;
  toggleXRay: () => void;
  toggleBlueprint: () => void;
  toggleExploded: () => void;
  toggleAssemblyMode: () => void;
  setAssemblyStepIndex: (index: number) => void;
  nextAssemblyStep: () => void;
  prevAssemblyStep: () => void;
  toggleAxes: () => void;
  setSearchQuery: (query: string) => void;
  toggleGroup: (group: string) => void;
  resetCamera: () => void;
  resetModel: () => void;
  setFullscreen: (value: boolean) => void;
  setModelLoadingState: (
    loading: boolean,
    error?: string | null,
    report?: ModelLoadReport | null
  ) => void;
  setActiveRightTab: (tab: 'inspector' | 'assistant') => void;
  setVisionModalOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setGesturePanelOpen: (open: boolean) => void;
  setControlMode: (mode: ControlMode) => void;
  updateGestureCalibration: (partial: Partial<GestureCalibrationData>) => void;
  resetGestureCalibration: () => void;
  setAuth: (user: AuthUser | null, token: string | null) => void;
}

const initialVehicle = VEHICLE_CATALOG[0];
const initialGroups = Array.from(new Set(initialVehicle.parts.map((p) => p.group)));

export const useViewerStore = create<ViewerState>((set, get) => ({
  vehicleId: initialVehicle.id,
  selectedPartId: 'engine',
  visualMode: 'normal',
  exploded: false,
  assemblyMode: false,
  assemblyStepIndex: 0,
  showAxes: true,
  searchQuery: '',
  openGroups: initialGroups,
  cameraResetToken: 0,
  modelResetToken: 0,
  isFullscreen: false,
  modelLoading: false,
  modelError: null,
  modelReport: null,
  activeRightTab: 'inspector',
  visionModalOpen: false,
  authModalOpen: false,
  gesturePanelOpen: false,
  controlMode: 'hybrid',
  gestureCalibration: loadSessionCalibration(),
  currentUser: null,
  authToken: null,

  setVehicleId: (vehicleId) => {
    const vehicle = getVehicleById(vehicleId);
    const groups = Array.from(new Set(vehicle.parts.map((p) => p.group)));
    const defaultPart =
      vehicle.parts.find((p) => p.kind === 'engine')?.id ??
      vehicle.parts[0]?.id ??
      null;
    set({
      vehicleId: vehicle.id,
      selectedPartId: defaultPart,
      openGroups: groups,
      searchQuery: '',
      exploded: false,
      visualMode: 'normal',
      assemblyMode: false,
      assemblyStepIndex: 0,
      modelError: null,
      modelResetToken: get().modelResetToken + 1,
      cameraResetToken: get().cameraResetToken + 1,
    });
  },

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
    set((state) => ({
      exploded: !state.exploded,
    })),

  toggleAssemblyMode: () => {
    const state = get();
    const vehicle = getVehicleById(state.vehicleId);
    const nextMode = !state.assemblyMode;
    const firstStep = vehicle.assemblySequence[0];
    set({
      assemblyMode: nextMode,
      assemblyStepIndex: 0,
      exploded: nextMode ? false : state.exploded,
      selectedPartId: nextMode && firstStep ? firstStep.partId : state.selectedPartId,
    });
  },

  setAssemblyStepIndex: (index) => {
    const state = get();
    const vehicle = getVehicleById(state.vehicleId);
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

  resetCamera: () =>
    set((state) => ({ cameraResetToken: state.cameraResetToken + 1 })),

  resetModel: () =>
    set((state) => ({
      visualMode: 'normal',
      exploded: false,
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
  setGesturePanelOpen: (open) => set({ gesturePanelOpen: open }),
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
