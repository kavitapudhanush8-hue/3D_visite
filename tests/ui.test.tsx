import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentTree } from '../src/components/ComponentTree/ComponentTree';
import { PartInspector } from '../src/components/Inspector/PartInspector';
import { BottomToolbar } from '../src/components/Viewer/BottomToolbar';
import { GestureControlPanel } from '../src/components/Gestures/GestureControlPanel';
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
});
