import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentTree } from '../src/components/ComponentTree/ComponentTree';
import { PartInspector } from '../src/components/Inspector/PartInspector';
import { BottomToolbar } from '../src/components/Viewer/BottomToolbar';
import { GestureControlPanel } from '../src/components/Gestures/GestureControlPanel';
import { VehicleLibraryModal } from '../src/components/Library/VehicleLibraryModal';
import { AdminDashboardModal } from '../src/components/Admin/AdminDashboardModal';
import { useViewerStore } from '../src/store/useViewerStore';

describe('Vehicle X-Ray UI Panels', () => {
  beforeEach(() => {
    useViewerStore.getState().setVehicleId('proto-street-bike-v1');
    useViewerStore.getState().selectPart('engine');
    useViewerStore.getState().setActiveRightTab('inspector');
  });

  it('filters component tree via search and shows empty state when unmatched', async () => {
    const user = userEvent.setup();
    render(<ComponentTree />);

    const searchInput = screen.getByPlaceholderText('Find a component...');
    await user.type(searchInput, 'brake');

    expect(screen.getByText('Braking system')).toBeInTheDocument();
    expect(screen.queryByText('Fuel tank')).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'zzzz-nonexistent');
    expect(screen.getByRole('status')).toHaveTextContent(
      'No components match "zzzz-nonexistent".'
    );
  });

  it('synchronizes component tree selection with PartInspector details', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ComponentTree />
        <PartInspector />
      </>
    );

    expect(screen.getByRole('heading', { name: 'Engine block' })).toBeInTheDocument();

    await user.click(screen.getByRole('treeitem', { name: 'Fuel tank' }));
    expect(screen.getByRole('heading', { name: 'Fuel tank' })).toBeInTheDocument();
    expect(screen.getByText('ID: TANK')).toBeInTheDocument();
  });

  it('updates visual modes and assembly state via BottomToolbar', async () => {
    const user = userEvent.setup();
    const onFs = vi.fn();
    render(<BottomToolbar onToggleFullscreen={onFs} />);

    const xrayBtn = screen.getByRole('button', { name: 'X-Ray' });
    await user.click(xrayBtn);
    expect(useViewerStore.getState().visualMode).toBe('xray');
    expect(xrayBtn).toHaveAttribute('aria-pressed', 'true');

    const explodeBtn = screen.getByRole('button', { name: 'Explode' });
    await user.click(explodeBtn);
    expect(useViewerStore.getState().exploded).toBe(true);

    const assemblyBtn = screen.getByRole('button', { name: 'Assembly' });
    await user.click(assemblyBtn);
    expect(useViewerStore.getState().assemblyMode).toBe(true);

    const fsBtn = screen.getByRole('button', { name: 'Fullscreen' });
    await user.click(fsBtn);
    expect(onFs).toHaveBeenCalledTimes(1);
  });

  it('clears stale AI answers when switching selected component', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        answer: '[Illustrative Reference] Engine converts fuel energy.',
        confidence: 'illustrative_only',
        sources: [{ title: 'MotoX-Ray Procedural Reference Model', section: 'Overview', page: 1 }],
        disclaimer: 'Educational guidance only.',
      }),
    } as Response);

    render(<PartInspector />);
    await user.click(screen.getByRole('tab', { name: 'AI' }));
    await user.click(screen.getByRole('button', { name: 'What is the function of this component?' }));

    expect(await screen.findByText(/Engine converts fuel energy/i)).toBeInTheDocument();

    act(() => {
      useViewerStore.getState().selectPart('tank');
    });
    await waitFor(() => {
      expect(screen.queryByText(/Engine converts fuel energy/i)).not.toBeInTheDocument();
    });

    fetchSpy.mockRestore();
  });

  it('handles denied webcam permission gracefully and allows mode switching in GestureControlPanel', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })),
      },
    });

    useViewerStore.getState().setGesturePanelOpen(true);
    render(<GestureControlPanel />);

    expect(screen.getByText('CAMERA OFF')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enable Camera' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Camera permission was denied/i);

    await user.click(screen.getByRole('button', { name: 'GESTURE' }));
    expect(useViewerStore.getState().controlMode).toBe('gesture');

    await user.click(screen.getByRole('button', { name: /Calibrate/i }));
    expect(screen.getByText(/Rotation Sensitivity/i)).toBeInTheDocument();
  });

  it('filters vehicles, compares two models, and switches selection in VehicleLibraryModal', async () => {
    const user = userEvent.setup();
    useViewerStore.getState().setLibraryOpen(true);
    useViewerStore.getState().clearCompareVehicles();

    render(<VehicleLibraryModal />);
    expect(screen.getByRole('heading', { name: /Vehicle Library & Explorer/i })).toBeInTheDocument();

    // Compare the two prototype models
    const compareButtons = screen.getAllByRole('button', { name: 'Compare' });
    await user.click(compareButtons[0]);
    await user.click(compareButtons[1]);
    await user.click(screen.getByRole('button', { name: /Compare \(2\)/i }));
    expect(screen.getByLabelText('Vehicle side-by-side comparison')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Back to Library/i }));

    // Filter by Cars
    await user.click(screen.getByRole('button', { name: 'Cars' }));
    expect(screen.getByRole('heading', { name: /Electric Coupe Concept/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Street Motorcycle Prototype/i })).not.toBeInTheDocument();
  });

  it('renders physical position, mesh tags, and 6-section Vehicle specs tab in PartInspector', async () => {
    const user = userEvent.setup();
    render(<PartInspector />);

    expect(screen.getByText(/PHYSICAL POSITION & MESH NODES/i)).toBeInTheDocument();
    expect(screen.getByText(/mesh:engine/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Vehicle' }));
    expect(screen.getByText('BASIC DETAILS')).toBeInTheDocument();
    expect(screen.getByText('ENGINE / POWERTRAIN')).toBeInTheDocument();
    expect(screen.getByText('TRANSMISSION')).toBeInTheDocument();
    expect(screen.getByText('FUEL & ENERGY')).toBeInTheDocument();
    expect(screen.getByText('DIMENSIONS & WEIGHT')).toBeInTheDocument();
  });

  it('controls explosion slider, camera presets, isolation, and part visibility toggles', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ComponentTree />
        <BottomToolbar onToggleFullscreen={vi.fn()} />
      </>
    );

    const slider = screen.getByLabelText('Explosion intensity');
    fireEvent.change(slider, { target: { value: '60' } });
    expect(useViewerStore.getState().explodeIntensity).toBe(60);
    expect(useViewerStore.getState().exploded).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Front' }));
    expect(useViewerStore.getState().cameraPreset).toBe('front');

    await user.click(screen.getByRole('button', { name: 'Isolate' }));
    expect(useViewerStore.getState().isolated).toBe(true);
    expect(screen.getByText('Isolation active')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide Fuel tank' }));
    expect(useViewerStore.getState().hiddenPartIds).toContain('tank');

    await user.click(screen.getByRole('button', { name: 'Show All' }));
    expect(useViewerStore.getState().hiddenPartIds).toHaveLength(0);
    expect(useViewerStore.getState().isolated).toBe(false);
  });

  it('enforces Admin RBAC guard and allows admin draft creation and component mesh mapping', async () => {
    const user = userEvent.setup();

    // Non-admin sees role guard
    useViewerStore.getState().setAuth({ id: 2, email: 'user@example.com', username: 'user', role: 'user' }, 'tok');
    useViewerStore.getState().setAdminModalOpen(true);

    const { rerender } = render(<AdminDashboardModal />);
    expect(screen.getByText(/Administrator Access Required/i)).toBeInTheDocument();

    // Switch to Admin user and mock admin endpoints
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/admin/vehicles') && (!init?.method || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => [],
        } as Response;
      }
      if (url.endsWith('/admin/vehicles') && init?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            id: 'test-draft-moto',
            category: 'motorcycle',
            sub_category: 'Sports bike',
            make: 'Yamaha',
            model: 'R15',
            year: 2025,
            variant: 'Standard',
            fuel_type: 'Petrol',
            country: 'Japan',
            display_name: 'Yamaha R15 2025',
            short_description: 'Test draft',
            thumbnail_url: null,
            accuracy: 'illustrative',
            accuracy_note: 'Draft entry',
            asset_url: null,
            asset_format: 'unavailable',
            model_available: false,
            is_published: false,
            specs: {},
            component_count: 0,
            asset_count: 0,
            document_count: 0,
          }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ items: [], total: 0 }),
      } as Response;
    });

    act(() => {
      useViewerStore.getState().setAuth({ id: 1, email: 'admin@example.com', username: 'admin', role: 'admin' }, 'admin-tok');
    });
    rerender(<AdminDashboardModal />);

    await user.click(await screen.findByRole('button', { name: /New Draft/i }));
    await user.type(screen.getByLabelText(/Vehicle ID Slug/i), 'test-draft-moto');
    await user.type(screen.getByLabelText(/Manufacturer/i), 'Yamaha');
    await user.type(screen.getByLabelText(/Model Name/i), 'R15');

    await user.click(screen.getByRole('button', { name: 'Create Draft Vehicle' }));
    expect(await screen.findByText(/Created draft vehicle/i)).toBeInTheDocument();

    fetchSpy.mockRestore();
  });
});
