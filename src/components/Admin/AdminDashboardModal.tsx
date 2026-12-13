import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AdminUploadRecord,
  AdminVehicleSummary,
  ApiComponentOut,
  apiClient,
  mapApiVehicleToDefinition,
  resolveApiAssetUrl,
} from '../../services/apiClient';
import { useViewerStore } from '../../store/useViewerStore';
import { AccuracyStatus, ComponentKind } from '../../types/vehicle';

type AdminTab = 'details' | 'assets' | 'components';

const COMPONENT_KINDS: ComponentKind[] = [
  'engine',
  'frame',
  'wheel',
  'braking',
  'suspension',
  'body',
  'control',
  'electrical',
];

export const AdminDashboardModal: React.FC = () => {
  const open = useViewerStore((s) => s.adminModalOpen);
  const setOpen = useViewerStore((s) => s.setAdminModalOpen);
  const setAuthModalOpen = useViewerStore((s) => s.setAuthModalOpen);
  const currentUser = useViewerStore((s) => s.currentUser);
  const authToken = useViewerStore((s) => s.authToken);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const fetchVehiclesCatalog = useViewerStore((s) => s.fetchVehiclesCatalog);
  const upsertVehicleInCatalog = useViewerStore((s) => s.upsertVehicleInCatalog);
  const removeVehicleFromCatalog = useViewerStore((s) => s.removeVehicleFromCatalog);

  const [vehicles, setVehicles] = useState<AdminVehicleSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('details');

  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Vehicle metadata form state
  const [formId, setFormId] = useState('');
  const [category, setCategory] = useState<'motorcycle' | 'car'>('motorcycle');
  const [subCategory, setSubCategory] = useState('Sports bike');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2025');
  const [variant, setVariant] = useState('Standard');
  const [fuelType, setFuelType] = useState('Petrol');
  const [country, setCountry] = useState('');
  const [accuracy, setAccuracy] = useState<AccuracyStatus>('illustrative');
  const [accuracyNote, setAccuracyNote] = useState(
    'Admin-registered entry. Attach verified OEM documentation before claiming verified accuracy.'
  );
  const [shortDesc, setShortDesc] = useState('');
  const [specDisplacement, setSpecDisplacement] = useState('');
  const [specPower, setSpecPower] = useState('');
  const [specWeight, setSpecWeight] = useState('');

  // Assets & discovered mesh nodes
  const [discoveredMeshes, setDiscoveredMeshes] = useState<string[]>([]);
  const [uploads, setUploads] = useState<AdminUploadRecord[]>([]);
  const [manualTitle, setManualTitle] = useState('');
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  // Component mapping form
  const [components, setComponents] = useState<ApiComponentOut[]>([]);
  const [partKey, setPartKey] = useState('');
  const [partName, setPartName] = useState('');
  const [partGroup, setPartGroup] = useState('Engine Assembly');
  const [partKind, setPartKind] = useState<ComponentKind>('engine');
  const [partMaterial, setPartMaterial] = useState('Unavailable (OEM source required)');
  const [partDesc, setPartDesc] = useState('');
  const [partFunc, setPartFunc] = useState('');
  const [partMeshNames, setPartMeshNames] = useState<string[]>([]);

  const isAdmin = Boolean(authToken && currentUser?.role === 'admin');

  const hydrateVehicleForm = useCallback((v: AdminVehicleSummary) => {
    setIsCreatingNew(false);
    setSelectedId(v.id);
    setFormId(v.id);
    setCategory(v.category === 'car' ? 'car' : 'motorcycle');
    setSubCategory(v.sub_category || 'Concept');
    setMake(v.make);
    setModel(v.model);
    setYear(v.year ? String(v.year) : '');
    setVariant(v.variant || '');
    setFuelType(v.fuel_type || 'Petrol');
    setCountry(v.country || '');
    setAccuracy(
      v.accuracy === 'verified' || v.accuracy === 'unavailable'
        ? v.accuracy
        : 'illustrative'
    );
    setAccuracyNote(v.accuracy_note || '');
    setShortDesc(v.short_description || '');
    setSpecDisplacement(String(v.specs?.powertrain?.displacementCc || ''));
    setSpecPower(String(v.specs?.performance?.maxPower || ''));
    setSpecWeight(String(v.specs?.dimensionsWeight?.kerbWeight || ''));
  }, []);

  const loadVehicleDetails = useCallback(
    async (vehicleId: string) => {
      if (!authToken) return;
      try {
        const [partsRes, uploadsRes] = await Promise.all([
          apiClient.getVehicleParts(vehicleId),
          apiClient.adminListUploads(authToken, vehicleId),
        ]);
        setComponents(partsRes.items);
        setUploads(uploadsRes);
      } catch {
        setComponents([]);
        setUploads([]);
      }
    },
    [authToken]
  );

  const loadAdminCatalog = useCallback(async () => {
    if (!authToken || currentUser?.role !== 'admin') return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const items = await apiClient.adminListVehicles(authToken);
      setVehicles(items);
      if (items.length > 0 && !selectedId && !isCreatingNew) {
        hydrateVehicleForm(items[0]);
        void loadVehicleDetails(items[0].id);
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load admin catalog.'
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, currentUser?.role, selectedId, isCreatingNew, hydrateVehicleForm, loadVehicleDetails]);

  useEffect(() => {
    if (open && isAdmin) {
      void loadAdminCatalog();
    }
  }, [open, isAdmin, loadAdminCatalog]);

  if (!open) return null;

  const startNewVehicle = () => {
    setIsCreatingNew(true);
    setSelectedId(null);
    setConfirmDeleteId(null);
    setFormId('');
    setCategory('motorcycle');
    setSubCategory('Sports bike');
    setMake('');
    setModel('');
    setYear('2025');
    setVariant('Standard');
    setFuelType('Petrol');
    setCountry('');
    setAccuracy('illustrative');
    setAccuracyNote(
      'Admin-registered draft. Attach a verified GLB model and OEM technical manuals before claiming verified accuracy.'
    );
    setShortDesc('');
    setSpecDisplacement('');
    setSpecPower('');
    setSpecWeight('');
    setComponents([]);
    setUploads([]);
    setDiscoveredMeshes([]);
    setActiveTab('details');
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedYear = year.trim() ? Number(year.trim()) : null;
    const specsPayload = {
      basic: {
        vehicleType: subCategory,
        country: country.trim() || 'Unavailable',
      },
      powertrain: {
        displacementCc: specDisplacement.trim() || 'Unavailable',
      },
      performance: {
        maxPower: specPower.trim() || 'Unavailable',
      },
      dimensionsWeight: {
        kerbWeight: specWeight.trim() || 'Unavailable',
      },
    };

    try {
      let saved: AdminVehicleSummary;
      if (isCreatingNew) {
        saved = await apiClient.adminCreateVehicle(authToken, {
          id: formId.trim().toLowerCase(),
          category,
          sub_category: subCategory.trim(),
          make: make.trim(),
          model: model.trim(),
          year: parsedYear,
          variant: variant.trim() || null,
          fuel_type: fuelType.trim(),
          country: country.trim() || null,
          short_description: shortDesc.trim(),
          accuracy,
          accuracy_note: accuracyNote.trim(),
          specs: specsPayload,
        });
        setStatusMessage(`Created draft vehicle "${saved.display_name}".`);
      } else if (selectedId) {
        saved = await apiClient.adminUpdateVehicle(authToken, selectedId, {
          category,
          sub_category: subCategory.trim(),
          make: make.trim(),
          model: model.trim(),
          year: parsedYear,
          variant: variant.trim() || null,
          fuel_type: fuelType.trim(),
          country: country.trim() || null,
          short_description: shortDesc.trim(),
          accuracy,
          accuracy_note: accuracyNote.trim(),
          specs: specsPayload,
        });
        setStatusMessage(`Updated metadata for "${saved.display_name}".`);
      } else {
        return;
      }

      hydrateVehicleForm(saved);
      await loadAdminCatalog();
      await loadVehicleDetails(saved.id);
      if (saved.is_published) {
        await fetchVehiclesCatalog();
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAssetUpload = async (
    assetType: 'image' | '3d_model' | 'manual',
    file: File | undefined
  ) => {
    if (!authToken || !selectedId || !file) return;
    setUploadingType(assetType);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.adminUploadVehicleAsset(
        authToken,
        selectedId,
        assetType,
        file,
        assetType === 'manual' ? manualTitle.trim() || file.name : undefined
      );
      if (res.discovered_mesh_names.length > 0) {
        setDiscoveredMeshes(res.discovered_mesh_names);
      }
      setStatusMessage(res.notes || `Uploaded ${assetType} successfully.`);
      await loadAdminCatalog();
      await loadVehicleDetails(selectedId);
      await fetchVehiclesCatalog();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Asset upload failed.');
    } finally {
      setUploadingType(null);
    }
  };

  const handleSaveComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !selectedId) return;
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await apiClient.adminUpsertComponent(authToken, selectedId, {
        part_key: partKey.trim(),
        name: partName.trim(),
        group_name: partGroup.trim(),
        kind: partKind,
        mesh_names: partMeshNames.length > 0 ? partMeshNames : [partKey.trim()],
        description: partDesc.trim(),
        primary_function: partFunc.trim(),
        material: partMaterial.trim() || 'Unavailable',
        material_verified: accuracy === 'verified',
        accuracy,
        explode_offset: [0, 0.45, 0],
      });
      setStatusMessage(`Saved component "${partName}" with mesh mapping.`);
      setPartKey('');
      setPartName('');
      setPartDesc('');
      setPartFunc('');
      setPartMeshNames([]);
      await loadAdminCatalog();
      await loadVehicleDetails(selectedId);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save component mapping.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteComponent = async (key: string) => {
    if (!authToken || !selectedId) return;
    try {
      await apiClient.adminDeleteComponent(authToken, selectedId, key);
      setStatusMessage(`Removed component "${key}".`);
      await loadAdminCatalog();
      await loadVehicleDetails(selectedId);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleTogglePublish = async (target: AdminVehicleSummary) => {
    if (!authToken) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await apiClient.adminPublishVehicle(
        authToken,
        target.id,
        !target.is_published
      );
      setStatusMessage(
        updated.is_published
          ? `Published "${updated.display_name}" to public library.`
          : `Moved "${updated.display_name}" back to draft.`
      );
      await loadAdminCatalog();
      await fetchVehiclesCatalog();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Publish validation failed.'
      );
    }
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    if (!authToken) return;
    try {
      await apiClient.adminDeleteVehicle(authToken, vehicleId);
      setConfirmDeleteId(null);
      removeVehicleFromCatalog(vehicleId);
      setStatusMessage(`Deleted vehicle "${vehicleId}".`);
      if (selectedId === vehicleId) {
        setSelectedId(null);
      }
      await loadAdminCatalog();
      await fetchVehiclesCatalog();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handlePreviewIn3D = async () => {
    if (!selectedId) return;
    const summary = vehicles.find((v) => v.id === selectedId);
    if (!summary) return;
    try {
      const def = mapApiVehicleToDefinition(summary, components);
      upsertVehicleInCatalog(def);
      setVehicleId(def.id);
      setOpen(false);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to preview draft.'
      );
    }
  };

  const activeVehicle = vehicles.find((v) => v.id === selectedId) ?? null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
    >
      <div className="modal-card wide admin-modal">
        <div className="modal-head">
          <div className="modal-title-row">
            <ShieldCheck size={18} />
            <h2 id="admin-modal-title">Admin Vehicle & Asset Studio</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close Admin Studio"
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {!isAdmin ? (
          <div className="admin-access-guard">
            <AlertTriangle size={24} />
            <h3>Administrator Access Required</h3>
            <p>
              Vehicle creation, GLB/glTF asset uploads, PDF manual indexing, and
              draft publishing are restricted to accounts with the{' '}
              <code>admin</code> role.
              {currentUser
                ? ` Currently signed in as "${currentUser.username}" (role: ${currentUser.role || 'user'}).`
                : ' You are not signed in.'}
            </p>
            <button
              type="button"
              className="tool-btn active"
              onClick={() => {
                setOpen(false);
                setAuthModalOpen(true);
              }}
            >
              Open Account Sign In
            </button>
          </div>
        ) : (
          <div className="admin-layout">
            <div className="admin-sidebar">
              <div className="admin-side-head">
                <span>VEHICLES ({vehicles.length})</span>
                <button
                  type="button"
                  className="tool-btn compact active"
                  onClick={startNewVehicle}
                >
                  <Plus size={13} /> New Draft
                </button>
              </div>
              <div className="admin-vehicle-list">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className={`admin-vehicle-item ${selectedId === v.id && !isCreatingNew ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="admin-vehicle-select"
                      onClick={() => {
                        hydrateVehicleForm(v);
                        void loadVehicleDetails(v.id);
                      }}
                    >
                      <strong>{v.display_name}</strong>
                      <small>
                        {v.is_published ? 'PUBLISHED' : 'DRAFT'} ·{' '}
                        {v.component_count} parts · {v.asset_count} assets
                      </small>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-main">
              {statusMessage && (
                <div className="admin-banner ok" role="status">
                  <CheckCircle2 size={14} /> <span>{statusMessage}</span>
                </div>
              )}
              {errorMessage && (
                <div className="admin-banner error" role="alert">
                  <AlertTriangle size={14} /> <span>{errorMessage}</span>
                </div>
              )}

              <div className="admin-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'details'}
                  className={activeTab === 'details' ? 'active' : ''}
                  onClick={() => setActiveTab('details')}
                >
                  1. Details & Specs
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'assets'}
                  className={activeTab === 'assets' ? 'active' : ''}
                  disabled={isCreatingNew || !selectedId}
                  onClick={() => setActiveTab('assets')}
                >
                  2. Assets & Manuals
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'components'}
                  className={activeTab === 'components' ? 'active' : ''}
                  disabled={isCreatingNew || !selectedId}
                  onClick={() => setActiveTab('components')}
                >
                  3. Components & Mesh Mapping ({components.length})
                </button>
              </div>

              {activeTab === 'details' && (
                <form className="admin-form" onSubmit={handleSaveVehicle}>
                  <div className="admin-grid-2">
                    <label>
                      Vehicle ID Slug
                      <input
                        type="text"
                        required
                        disabled={!isCreatingNew}
                        placeholder="e.g. yamaha-r15-v4-2025"
                        value={formId}
                        onChange={(e) => setFormId(e.target.value)}
                      />
                    </label>
                    <label>
                      Category
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(
                            e.target.value === 'car' ? 'car' : 'motorcycle'
                          )
                        }
                      >
                        <option value="motorcycle">Motorcycle</option>
                        <option value="car">Car</option>
                      </select>
                    </label>
                    <label>
                      Manufacturer (Make)
                      <input
                        type="text"
                        required
                        placeholder="e.g. Yamaha"
                        value={make}
                        onChange={(e) => setMake(e.target.value)}
                      />
                    </label>
                    <label>
                      Model Name
                      <input
                        type="text"
                        required
                        placeholder="e.g. R15 V4"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                      />
                    </label>
                    <label>
                      Sub-Category
                      <input
                        type="text"
                        required
                        value={subCategory}
                        onChange={(e) => setSubCategory(e.target.value)}
                      />
                    </label>
                    <label>
                      Year
                      <input
                        type="number"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                      />
                    </label>
                    <label>
                      Variant
                      <input
                        type="text"
                        value={variant}
                        onChange={(e) => setVariant(e.target.value)}
                      />
                    </label>
                    <label>
                      Fuel / Energy Type
                      <input
                        type="text"
                        required
                        value={fuelType}
                        onChange={(e) => setFuelType(e.target.value)}
                      />
                    </label>
                    <label>
                      Country
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                      />
                    </label>
                    <label>
                      Data Verification Status
                      <select
                        value={accuracy}
                        onChange={(e) =>
                          setAccuracy(e.target.value as AccuracyStatus)
                        }
                      >
                        <option value="illustrative">Illustrative</option>
                        <option value="verified">Verified (requires manual)</option>
                        <option value="unavailable">Unavailable</option>
                      </select>
                    </label>
                  </div>

                  <div className="admin-grid-3">
                    <label>
                      Displacement (cc)
                      <input
                        type="text"
                        placeholder="Unavailable or OEM value"
                        value={specDisplacement}
                        onChange={(e) => setSpecDisplacement(e.target.value)}
                      />
                    </label>
                    <label>
                      Max Power
                      <input
                        type="text"
                        placeholder="Unavailable or OEM value"
                        value={specPower}
                        onChange={(e) => setSpecPower(e.target.value)}
                      />
                    </label>
                    <label>
                      Kerb Weight
                      <input
                        type="text"
                        placeholder="Unavailable or OEM value"
                        value={specWeight}
                        onChange={(e) => setSpecWeight(e.target.value)}
                      />
                    </label>
                  </div>

                  <label>
                    Description
                    <textarea
                      rows={2}
                      value={shortDesc}
                      onChange={(e) => setShortDesc(e.target.value)}
                    />
                  </label>
                  <label>
                    Accuracy & Source Disclaimer
                    <input
                      type="text"
                      required
                      value={accuracyNote}
                      onChange={(e) => setAccuracyNote(e.target.value)}
                    />
                  </label>

                  <div className="admin-action-bar">
                    <button
                      type="submit"
                      className="tool-btn active"
                      disabled={loading}
                    >
                      {isCreatingNew ? 'Create Draft Vehicle' : 'Save Changes'}
                    </button>

                    {activeVehicle && !isCreatingNew && (
                      <>
                        <button
                          type="button"
                          className="tool-btn"
                          onClick={handlePreviewIn3D}
                        >
                          <Eye size={14} /> Preview in 3D
                        </button>
                        <button
                          type="button"
                          className="tool-btn"
                          onClick={() => void handleTogglePublish(activeVehicle)}
                        >
                          {activeVehicle.is_published
                            ? 'Unpublish Draft'
                            : 'Validate & Publish'}
                        </button>
                        {confirmDeleteId === activeVehicle.id ? (
                          <>
                            <button
                              type="button"
                              className="tool-btn danger"
                              onClick={() =>
                                void handleDeleteVehicle(activeVehicle.id)
                              }
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              className="tool-btn"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="tool-btn"
                            onClick={() => setConfirmDeleteId(activeVehicle.id)}
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </form>
              )}

              {activeTab === 'assets' && activeVehicle && (
                <div className="admin-assets-pane">
                  <div className="admin-upload-grid">
                    <div className="upload-box">
                      <ImageIcon size={18} />
                      <strong>Vehicle Thumbnail</strong>
                      <small>JPG, PNG, or WebP (max 5 MB)</small>
                      <input
                        type="file"
                        aria-label="Upload vehicle image"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        disabled={uploadingType === 'image'}
                        onChange={(e) =>
                          void handleAssetUpload('image', e.target.files?.[0])
                        }
                      />
                      {activeVehicle.thumbnail_url && (
                        <img
                          className="admin-thumb-preview"
                          src={
                            resolveApiAssetUrl(activeVehicle.thumbnail_url) ||
                            undefined
                          }
                          alt={`${activeVehicle.display_name} thumbnail`}
                        />
                      )}
                    </div>

                    <div className="upload-box">
                      <Box size={18} />
                      <strong>3D Model Asset</strong>
                      <small>Binary .glb or .gltf 2.0 (max 50 MB)</small>
                      <input
                        type="file"
                        aria-label="Upload 3D GLB or glTF model"
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        disabled={uploadingType === '3d_model'}
                        onChange={(e) =>
                          void handleAssetUpload(
                            '3d_model',
                            e.target.files?.[0]
                          )
                        }
                      />
                      {activeVehicle.asset_url && (
                        <code>{activeVehicle.asset_url}</code>
                      )}
                    </div>

                    <div className="upload-box">
                      <FileText size={18} />
                      <strong>Technical Manual (PDF)</strong>
                      <small>Indexed for AI RAG retrieval (max 20 MB)</small>
                      <input
                        type="text"
                        placeholder="Manual title (optional)"
                        value={manualTitle}
                        onChange={(e) => setManualTitle(e.target.value)}
                      />
                      <input
                        type="file"
                        aria-label="Upload technical PDF manual"
                        accept=".pdf,application/pdf"
                        disabled={uploadingType === 'manual'}
                        onChange={(e) =>
                          void handleAssetUpload('manual', e.target.files?.[0])
                        }
                      />
                    </div>
                  </div>

                  {discoveredMeshes.length > 0 && (
                    <div className="detail-block">
                      <span className="detail-label">
                        DISCOVERED 3D MESH NODES ({discoveredMeshes.length})
                      </span>
                      <div className="related-chips">
                        {discoveredMeshes.map((mesh) => (
                          <span key={mesh} className="part-id">
                            {mesh}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {uploads.length > 0 && (
                    <div className="detail-block">
                      <span className="detail-label">RECENT UPLOAD LOG</span>
                      <ul className="source-list">
                        {uploads.map((u) => (
                          <li key={u.id}>
                            <strong>{u.asset_type}</strong> — {u.notes} (
                            {u.status})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'components' && activeVehicle && (
                <div className="admin-components-pane">
                  <form className="admin-form" onSubmit={handleSaveComponent}>
                    <div className="admin-grid-3">
                      <label>
                        Component Key (ID)
                        <input
                          type="text"
                          required
                          placeholder="e.g. engine"
                          value={partKey}
                          onChange={(e) => setPartKey(e.target.value)}
                        />
                      </label>
                      <label>
                        Display Name
                        <input
                          type="text"
                          required
                          placeholder="e.g. Engine Assembly"
                          value={partName}
                          onChange={(e) => setPartName(e.target.value)}
                        />
                      </label>
                      <label>
                        Assembly Group
                        <input
                          type="text"
                          required
                          value={partGroup}
                          onChange={(e) => setPartGroup(e.target.value)}
                        />
                      </label>
                      <label>
                        Kind
                        <select
                          value={partKind}
                          onChange={(e) =>
                            setPartKind(e.target.value as ComponentKind)
                          }
                        >
                          {COMPONENT_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Material
                        <input
                          type="text"
                          value={partMaterial}
                          onChange={(e) => setPartMaterial(e.target.value)}
                        />
                      </label>
                      <label>
                        Mapped 3D Mesh IDs (comma-separated)
                        <input
                          type="text"
                          placeholder="mesh_engine, cylinder"
                          value={partMeshNames.join(', ')}
                          onChange={(e) =>
                            setPartMeshNames(
                              e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                        />
                      </label>
                    </div>

                    {discoveredMeshes.length > 0 && (
                      <div className="related-chips">
                        <span className="detail-label" style={{ width: '100%' }}>
                          CLICK DISCOVERED MESHES TO MAP:
                        </span>
                        {discoveredMeshes.map((mesh) => {
                          const active = partMeshNames.includes(mesh);
                          return (
                            <button
                              type="button"
                              key={mesh}
                              className={`related-chip ${active ? 'active' : ''}`}
                              onClick={() =>
                                setPartMeshNames((prev) =>
                                  prev.includes(mesh)
                                    ? prev.filter((m) => m !== mesh)
                                    : [...prev, mesh]
                                )
                              }
                            >
                              {mesh}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="admin-grid-2">
                      <label>
                        Description
                        <input
                          type="text"
                          required
                          value={partDesc}
                          onChange={(e) => setPartDesc(e.target.value)}
                        />
                      </label>
                      <label>
                        Primary Function
                        <input
                          type="text"
                          required
                          value={partFunc}
                          onChange={(e) => setPartFunc(e.target.value)}
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="tool-btn active"
                      disabled={loading}
                    >
                      <Upload size={14} /> Save Component & Mesh Mapping
                    </button>
                  </form>

                  <div className="admin-part-list">
                    <span className="detail-label">
                      MAPPED COMPONENTS ({components.length})
                    </span>
                    {components.length === 0 ? (
                      <p className="muted-copy">No component records mapped yet.</p>
                    ) : (
                      components.map((c) => (
                        <div key={c.part_key} className="admin-part-row">
                          <div>
                            <strong>{c.name}</strong>{' '}
                            <span className="part-id">{c.part_key}</span>
                            <small>
                              {' '}
                              · meshes:{' '}
                              {(c.mesh_names || []).join(', ') || c.part_key}
                            </small>
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete ${c.name}`}
                            onClick={() =>
                              void handleDeleteComponent(c.part_key)
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
