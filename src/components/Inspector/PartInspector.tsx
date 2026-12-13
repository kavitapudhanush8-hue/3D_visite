import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Box,
  Car,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Focus,
  Info,
  RotateCcw,
  Send,
  Wrench,
} from 'lucide-react';
import { getVehicleById } from '../../data/vehicles/catalog';
import { apiClient, AssistantAskResponse } from '../../services/apiClient';
import { useViewerStore } from '../../store/useViewerStore';

const SUGGESTED_QUESTIONS = [
  'What is the function of this component?',
  'Which components connect to it?',
  'Explain this component in simple language.',
];

export const PartInspector: React.FC = () => {
  const vehiclesCatalog = useViewerStore((s) => s.vehiclesCatalog);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const selectPart = useViewerStore((s) => s.selectPart);
  const resetCamera = useViewerStore((s) => s.resetCamera);
  const isolated = useViewerStore((s) => s.isolated);
  const toggleIsolate = useViewerStore((s) => s.toggleIsolate);
  const focusSelectedPart = useViewerStore((s) => s.focusSelectedPart);
  const assemblyMode = useViewerStore((s) => s.assemblyMode);
  const assemblyStepIndex = useViewerStore((s) => s.assemblyStepIndex);
  const nextAssemblyStep = useViewerStore((s) => s.nextAssemblyStep);
  const prevAssemblyStep = useViewerStore((s) => s.prevAssemblyStep);
  const setAssemblyStepIndex = useViewerStore((s) => s.setAssemblyStepIndex);
  const activeRightTab = useViewerStore((s) => s.activeRightTab);
  const setActiveRightTab = useViewerStore((s) => s.setActiveRightTab);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnswer, setAiAnswer] = useState<AssistantAskResponse | null>(null);

  useEffect(() => {
    setAiAnswer(null);
    setAiError(null);
  }, [vehicleId, selectedPartId]);

  const vehicle = getVehicleById(vehicleId, vehiclesCatalog);
  const part =
    vehicle.parts.find((p) => p.id === selectedPartId) ??
    vehicle.parts[0] ??
    null;
  const parentPart =
    part && part.parentId
      ? vehicle.parts.find((p) => p.id === part.parentId) ?? null
      : null;
  const partSources = part
    ? vehicle.sources.filter((s) => part.sourceIds.includes(s.id))
    : [];
  const activeAssemblyStep =
    vehicle.assemblySequence[assemblyStepIndex] ?? null;

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAsking(true);
    setAiError(null);
    try {
      const result = await apiClient.askAssistant({
        vehicle_id: vehicle.id,
        part_id: part?.id ?? null,
        question: trimmed,
      });
      setAiAnswer(result);
    } catch (err: unknown) {
      setAiAnswer(null);
      setAiError(
        err instanceof Error
          ? err.message
          : 'AI assistant backend is currently unavailable.'
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <aside
      className="panel right-panel"
      aria-label="Component inspector and assistant"
    >
      <div className="panel-head">
        <div>
          <span className="eyebrow">INSPECTION DATA</span>
          <h2>
            {activeRightTab === 'inspector'
              ? 'Part inspector'
              : activeRightTab === 'specs'
                ? 'Vehicle profile'
                : 'AI assistant'}
          </h2>
        </div>
        <div className="tab-switch" role="tablist" aria-label="Right panel mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeRightTab === 'inspector'}
            className={`tab-pill ${activeRightTab === 'inspector' ? 'active' : ''}`}
            onClick={() => setActiveRightTab('inspector')}
          >
            <Crosshair size={13} /> Part
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeRightTab === 'specs'}
            className={`tab-pill ${activeRightTab === 'specs' ? 'active' : ''}`}
            onClick={() => setActiveRightTab('specs')}
          >
            <Car size={13} /> Vehicle
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeRightTab === 'assistant'}
            className={`tab-pill ${activeRightTab === 'assistant' ? 'active' : ''}`}
            onClick={() => setActiveRightTab('assistant')}
          >
            <Bot size={13} /> AI
          </button>
        </div>
      </div>

      {assemblyMode && activeAssemblyStep && (
        <div className="assembly-card" aria-label="Guided assembly sequence">
          <div className="assembly-head">
            <span>
              <Wrench size={13} /> STEP {activeAssemblyStep.stepNumber} OF{' '}
              {vehicle.assemblySequence.length}
            </span>
            <span className="assembly-status">
              {activeAssemblyStep.verified ? 'VERIFIED' : 'ILLUSTRATIVE'}
            </span>
          </div>
          <div className="assembly-progress" aria-hidden="true">
            <div
              className="assembly-bar"
              style={{
                width: `${
                  ((assemblyStepIndex + 1) / vehicle.assemblySequence.length) *
                  100
                }%`,
              }}
            />
          </div>
          <strong>{activeAssemblyStep.title}</strong>
          <p>{activeAssemblyStep.description}</p>
          <div className="assembly-controls">
            <button
              type="button"
              onClick={prevAssemblyStep}
              disabled={assemblyStepIndex === 0}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              onClick={() => setAssemblyStepIndex(0)}
              title="Restart sequence"
            >
              <RotateCcw size={13} />
            </button>
            <button
              type="button"
              onClick={nextAssemblyStep}
              disabled={
                assemblyStepIndex >= vehicle.assemblySequence.length - 1
              }
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {activeRightTab === 'inspector' ? (
        part ? (
          <div className="inspector-scroll">
            <div className="part-visual">
              <div className="visual-grid" />
              <div className="part-orbit">
                <div className="orbit-ring" />
                <div className="part-symbol">
                  <Box size={32} />
                </div>
              </div>
              <span className="visual-tag">
                COMPONENT /{' '}
                {String(vehicle.parts.indexOf(part) + 1).padStart(2, '0')}
              </span>
            </div>

            <div className="part-title">
              <span className="eyebrow">{part.group.toUpperCase()}</span>
              <h2>{part.name}</h2>
              <div className="part-meta-ids">
                <span className="part-id">ID: {part.id.toUpperCase()}</span>
                {parentPart && (
                  <button
                    type="button"
                    className="parent-link"
                    onClick={() => selectPart(parentPart.id)}
                  >
                    Parent: {parentPart.name}
                  </button>
                )}
              </div>
            </div>

            <div className="detail-block">
              <span className="detail-label">OVERVIEW</span>
              <p>{part.description}</p>
            </div>

            <div className="detail-block">
              <span className="detail-label">PRIMARY FUNCTION</span>
              <p>{part.primaryFunction}</p>
            </div>

            {part.workingPrinciple && (
              <div className="detail-block">
                <span className="detail-label">WORKING PRINCIPLE</span>
                <p>{part.workingPrinciple}</p>
              </div>
            )}

            <div className="detail-block">
              <span className="detail-label">PHYSICAL POSITION & MESH NODES</span>
              <p>{part.physicalPosition || 'Positioned within parent assembly.'}</p>
              <div className="related-chips" style={{ marginTop: 6 }}>
                {part.meshNames.map((meshName) => (
                  <span key={meshName} className="part-id">
                    mesh:{meshName}
                  </span>
                ))}
              </div>
            </div>

            <div className="detail-block">
              <span className="detail-label">MAINTENANCE & SAFETY</span>
              <ul className="spec-list">
                <li>
                  <span>Maintenance</span>
                  <b>{part.maintenanceInfo || 'Unavailable (OEM manual required)'}</b>
                </li>
                <li>
                  <span>Common Failures</span>
                  <b>{part.commonFailures || 'Unavailable (OEM manual required)'}</b>
                </li>
                <li>
                  <span>Safety</span>
                  <b>{part.safetyPrecautions || 'Consult qualified technician and OEM documentation.'}</b>
                </li>
              </ul>
            </div>

            <div className="spec-row">
              <div>
                <span className="detail-label">MATERIAL</span>
                <b>{part.material}</b>
              </div>
              <div>
                <span className="detail-label">ACCURACY</span>
                <b
                  className={
                    part.accuracy === 'verified' ? 'status-ok' : 'status-warn'
                  }
                >
                  ● {part.accuracy.toUpperCase()}
                </b>
              </div>
            </div>

            {part.specifications.length > 0 && (
              <div className="detail-block">
                <span className="detail-label">SPECIFICATIONS</span>
                <ul className="spec-list">
                  {part.specifications.map((spec) => (
                    <li key={spec.label}>
                      <span>{spec.label}</span>
                      <b>
                        {spec.value}
                        {spec.unit ? ` ${spec.unit}` : ''}
                      </b>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {part.relatedIds.length > 0 && (
              <div className="detail-block">
                <span className="detail-label">CONNECTED / RELATED</span>
                <div className="related-chips">
                  {part.relatedIds.map((relId) => {
                    const rel = vehicle.parts.find((p) => p.id === relId);
                    if (!rel) return null;
                    return (
                      <button
                        type="button"
                        key={relId}
                        className="related-chip"
                        onClick={() => selectPart(rel.id)}
                      >
                        {rel.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="detail-block">
              <span className="detail-label">
                <BookOpen size={11} /> SOURCE REFERENCES
              </span>
              {partSources.length > 0 ? (
                <ul className="source-list">
                  {partSources.map((src) => (
                    <li key={src.id}>
                      <strong>{src.title}</strong>
                      {src.section && <span> — {src.section}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-copy">No verified OEM sources attached.</p>
              )}
            </div>

            <div className="inspector-note">
              <Info size={15} />
              <p>{vehicle.accuracyNote}</p>
            </div>

            <div className="inspector-action-row">
              <button
                type="button"
                className="focus-btn"
                onClick={focusSelectedPart}
              >
                <Crosshair size={14} /> FOCUS PART
              </button>
              <button
                type="button"
                className={`focus-btn ${isolated ? 'active' : ''}`}
                aria-pressed={isolated}
                onClick={toggleIsolate}
              >
                <Focus size={14} /> {isolated ? 'SHOW ALL' : 'ISOLATE'}
              </button>
              <button type="button" className="focus-btn" onClick={resetCamera}>
                <RotateCcw size={14} /> RESET VIEW
              </button>
            </div>
          </div>
        ) : (
          <div className="inspector-scroll">
            <div className="detail-block">
              <span className="detail-label">NO COMPONENT SELECTED</span>
              <p>
                This catalog entry has no component assembly records yet. Switch
                to the <b>Vehicle</b> tab to review its catalog profile.
              </p>
            </div>
            <div className="inspector-note">
              <Info size={15} />
              <p>{vehicle.accuracyNote}</p>
            </div>
          </div>
        )
      ) : activeRightTab === 'specs' ? (
        <div className="inspector-scroll">
          <div className="part-title">
            <span className="eyebrow">
              {vehicle.category.toUpperCase()} · {vehicle.subCategory.toUpperCase()}
            </span>
            <h2>
              {vehicle.make} {vehicle.model}
            </h2>
            <div className="part-meta-ids">
              <span className="part-id">
                {vehicle.year ?? 'PROTOTYPE'} · {vehicle.variant ?? 'Standard'}
              </span>
              <span className="part-id">{vehicle.fuelType}</span>
            </div>
          </div>

          <div className="detail-block">
            <span className="detail-label">BASIC DETAILS</span>
            <ul className="spec-list">
              <li>
                <span>Type</span>
                <b>{vehicle.specs.basic?.vehicleType || vehicle.subCategory}</b>
              </li>
              <li>
                <span>Country</span>
                <b>{vehicle.specs.basic?.country || vehicle.country || 'Unavailable'}</b>
              </li>
              <li>
                <span>3D Asset</span>
                <b>{vehicle.modelAvailable ? vehicle.assetFormat : 'Unavailable'}</b>
              </li>
            </ul>
          </div>

          <div className="detail-block">
            <span className="detail-label">ENGINE / POWERTRAIN</span>
            <ul className="spec-list">
              <li>
                <span>Type</span>
                <b>{vehicle.specs.powertrain?.engineType || 'Unavailable'}</b>
              </li>
              <li>
                <span>Displacement</span>
                <b>{vehicle.specs.powertrain?.displacementCc || 'Unavailable'}</b>
              </li>
              <li>
                <span>Cooling</span>
                <b>{vehicle.specs.powertrain?.cooling || 'Unavailable'}</b>
              </li>
              <li>
                <span>Battery / Motor</span>
                <b>
                  {vehicle.specs.powertrain?.batteryCapacity ||
                    vehicle.specs.powertrain?.motorType ||
                    'Unavailable'}
                </b>
              </li>
            </ul>
          </div>

          <div className="detail-block">
            <span className="detail-label">PERFORMANCE</span>
            <ul className="spec-list">
              <li>
                <span>Max Power</span>
                <b>{vehicle.specs.performance?.maxPower || 'Unavailable'}</b>
              </li>
              <li>
                <span>Max Torque</span>
                <b>{vehicle.specs.performance?.maxTorque || 'Unavailable'}</b>
              </li>
              <li>
                <span>Top Speed</span>
                <b>{vehicle.specs.performance?.topSpeed || 'Unavailable'}</b>
              </li>
              <li>
                <span>Acceleration</span>
                <b>{vehicle.specs.performance?.acceleration || 'Unavailable'}</b>
              </li>
              <li>
                <span>Efficiency / Range</span>
                <b>
                  {vehicle.specs.performance?.efficiency ||
                    vehicle.specs.performance?.range ||
                    'Unavailable'}
                </b>
              </li>
            </ul>
          </div>

          <div className="detail-block">
            <span className="detail-label">TRANSMISSION</span>
            <ul className="spec-list">
              <li>
                <span>Transmission</span>
                <b>{vehicle.specs.transmission?.transmissionType || 'Unavailable'}</b>
              </li>
              <li>
                <span>Gears</span>
                <b>{vehicle.specs.transmission?.gears || 'Unavailable'}</b>
              </li>
              <li>
                <span>Clutch Type</span>
                <b>{vehicle.specs.transmission?.clutchType || 'Unavailable'}</b>
              </li>
              <li>
                <span>Drive Type</span>
                <b>{vehicle.specs.transmission?.driveType || 'Unavailable'}</b>
              </li>
            </ul>
          </div>

          <div className="detail-block">
            <span className="detail-label">FUEL & ENERGY</span>
            <ul className="spec-list">
              <li>
                <span>Fuel / Energy</span>
                <b>{vehicle.specs.fuelEnergy?.fuelType || vehicle.fuelType}</b>
              </li>
              <li>
                <span>Tank / Battery</span>
                <b>
                  {vehicle.specs.fuelEnergy?.tankCapacity ||
                    vehicle.specs.fuelEnergy?.batteryCapacity ||
                    'Unavailable'}
                </b>
              </li>
              <li>
                <span>Charging Type</span>
                <b>{vehicle.specs.fuelEnergy?.chargingType || 'Unavailable'}</b>
              </li>
              <li>
                <span>Charging Time</span>
                <b>{vehicle.specs.fuelEnergy?.chargingTime || 'Unavailable'}</b>
              </li>
            </ul>
          </div>

          <div className="detail-block">
            <span className="detail-label">DIMENSIONS & WEIGHT</span>
            <ul className="spec-list">
              <li>
                <span>L × W × H</span>
                <b>
                  {vehicle.specs.dimensionsWeight?.length || 'Unavailable'}
                </b>
              </li>
              <li>
                <span>Wheelbase</span>
                <b>{vehicle.specs.dimensionsWeight?.wheelbase || 'Unavailable'}</b>
              </li>
              <li>
                <span>Ground Clearance</span>
                <b>{vehicle.specs.dimensionsWeight?.groundClearance || 'Unavailable'}</b>
              </li>
              <li>
                <span>Seat Height</span>
                <b>{vehicle.specs.dimensionsWeight?.seatHeight || 'Unavailable'}</b>
              </li>
              <li>
                <span>Kerb / Gross Weight</span>
                <b>{vehicle.specs.dimensionsWeight?.kerbWeight || 'Unavailable'}</b>
              </li>
            </ul>
          </div>

          <div className="inspector-note">
            <Info size={15} />
            <p>{vehicle.accuracyNote}</p>
          </div>
        </div>
      ) : (
        <div className="assistant-pane">
          <div className="assistant-context">
            <span className="detail-label">CONTEXT LOCKED</span>
            <strong>
              {vehicle.model} → {part ? part.name : 'Vehicle Overview'}
            </strong>
            <p>
              Answers are grounded strictly in backend vehicle documentation.
              Unverified repair specs are refused.
            </p>
          </div>

          <div className="quick-prompts">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                type="button"
                key={q}
                className="quick-prompt-btn"
                onClick={() => {
                  setQuestion(q);
                  void handleAsk(q);
                }}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            className="assistant-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk(question);
            }}
          >
            <label htmlFor="ai-question" className="sr-only">
              Ask about selected component
            </label>
            <input
              id="ai-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Ask about ${part ? part.name : vehicle.model}...`}
              maxLength={400}
            />
            <button type="submit" disabled={asking || !question.trim()}>
              <Send size={14} />
            </button>
          </form>

          {asking && (
            <div className="assistant-status" role="status">
              Querying grounded knowledge base...
            </div>
          )}

          {aiError && (
            <div className="assistant-error" role="alert">
              <strong>Assistant unavailable:</strong> {aiError}
            </div>
          )}

          {aiAnswer && (
            <div className="assistant-reply">
              <div className="reply-meta">
                <span>CONFIDENCE</span>
                <b>{aiAnswer.confidence.toUpperCase()}</b>
              </div>
              <p>{aiAnswer.answer}</p>
              {aiAnswer.sources.length > 0 && (
                <div className="reply-sources">
                  <span className="detail-label">CITATIONS</span>
                  <ul>
                    {aiAnswer.sources.map((s, idx) => (
                      <li key={`${s.title}-${idx}`}>
                        {s.title}
                        {s.section ? ` (${s.section})` : ''}
                        {s.page ? ` p.${s.page}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <small className="reply-disclaimer">{aiAnswer.disclaimer}</small>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
