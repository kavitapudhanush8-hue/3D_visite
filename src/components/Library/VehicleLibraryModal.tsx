import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bike,
  Box,
  Car,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  Sparkles,
  X,
  AlertCircle,
} from 'lucide-react';
import { useViewerStore } from '../../store/useViewerStore';
import { VehicleDefinition } from '../../types/vehicle';

const MOTORCYCLE_SUBCATEGORIES = [
  'Sports bike',
  'Naked bike',
  'Cruiser',
  'Adventure motorcycle',
  'Scooter',
  'Electric motorcycle',
];

const CAR_SUBCATEGORIES = [
  'Hatchback',
  'Sedan',
  'SUV',
  'Sports car',
  'Luxury car',
  'Electric car',
  'Hybrid car',
];

function SpecValue({ value }: { value?: string }) {
  return <span>{value || 'Unavailable'}</span>;
}

export const VehicleLibraryModal: React.FC = () => {
  const open = useViewerStore((s) => s.libraryOpen);
  const setOpen = useViewerStore((s) => s.setLibraryOpen);
  const catalog = useViewerStore((s) => s.vehiclesCatalog);
  const catalogSource = useViewerStore((s) => s.catalogSource);
  const catalogLoading = useViewerStore((s) => s.catalogLoading);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const recentlyViewedIds = useViewerStore((s) => s.recentlyViewedIds);
  const compareIds = useViewerStore((s) => s.compareVehicleIds);
  const toggleCompare = useViewerStore((s) => s.toggleCompareVehicle);
  const clearCompare = useViewerStore((s) => s.clearCompareVehicles);

  const [categoryFilter, setCategoryFilter] = useState<'all' | 'motorcycle' | 'car'>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [fuelFilter, setFuelFilter] = useState<string>('all');
  const [readyOnly, setReadyOnly] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'default' | 'make' | 'model' | 'year'>('default');
  const [showCompareView, setShowCompareView] = useState<boolean>(false);

  const subCategories = useMemo(() => {
    if (categoryFilter === 'motorcycle') return MOTORCYCLE_SUBCATEGORIES;
    if (categoryFilter === 'car') return CAR_SUBCATEGORIES;
    return Array.from(new Set(catalog.map((v) => v.subCategory)));
  }, [categoryFilter, catalog]);

  const years = useMemo(() => {
    return Array.from(
      new Set(catalog.map((v) => v.year).filter((y): y is number => y !== null))
    ).sort((a, b) => b - a);
  }, [catalog]);

  const fuels = useMemo(() => {
    return Array.from(new Set(catalog.map((v) => v.fuelType).filter(Boolean)));
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalog.filter((v) => {
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (subCategoryFilter !== 'all' && v.subCategory !== subCategoryFilter) return false;
      if (yearFilter !== 'all' && String(v.year ?? '') !== yearFilter) return false;
      if (fuelFilter !== 'all' && v.fuelType !== fuelFilter) return false;
      if (readyOnly && !v.modelAvailable) return false;
      if (q) {
        const hay = `${v.make} ${v.model} ${v.variant ?? ''} ${v.subCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'make') {
      return [...list].sort((a, b) => a.make.localeCompare(b.make));
    }
    if (sortBy === 'model') {
      return [...list].sort((a, b) => a.model.localeCompare(b.model));
    }
    if (sortBy === 'year') {
      return [...list].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    }
    return [...list].sort((a, b) => Number(b.modelAvailable) - Number(a.modelAvailable));
  }, [catalog, categoryFilter, subCategoryFilter, yearFilter, fuelFilter, readyOnly, search, sortBy]);

  const recentVehicles = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => catalog.find((v) => v.id === id))
        .filter((v): v is VehicleDefinition => Boolean(v)),
    [recentlyViewedIds, catalog]
  );

  const comparedVehicles = useMemo(
    () =>
      compareIds
        .map((id) => catalog.find((v) => v.id === id))
        .filter((v): v is VehicleDefinition => Boolean(v)),
    [compareIds, catalog]
  );

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-library-title"
    >
      <div className="library-modal">
        <div className="modal-head">
          <div className="modal-title-row">
            <Layers size={19} />
            <div>
              <h3 id="vehicle-library-title">Vehicle Library & Explorer</h3>
              <small className="library-sub">
                Catalog source: {catalogSource === 'api' ? 'Backend Database API' : 'Local Prototype Fallback'} ·{' '}
                {catalog.length} vehicles
              </small>
            </div>
          </div>
          <div className="library-head-actions">
            {compareIds.length >= 2 && (
              <button
                type="button"
                className={`tool-btn ${showCompareView ? 'active' : ''}`}
                onClick={() => setShowCompareView((v) => !v)}
              >
                <ArrowLeftRight size={14} />
                {showCompareView ? 'Back to Library' : `Compare (${compareIds.length})`}
              </button>
            )}
            {compareIds.length > 0 && (
              <button type="button" className="tool-btn" onClick={clearCompare}>
                Clear Compare
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="Close vehicle library"
              onClick={() => setOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {showCompareView && comparedVehicles.length === 2 ? (
          <div className="compare-grid" aria-label="Vehicle side-by-side comparison">
            {[
              { label: 'Manufacturer', get: (v: VehicleDefinition) => v.make },
              { label: 'Model', get: (v: VehicleDefinition) => v.model },
              { label: 'Category / Subtype', get: (v: VehicleDefinition) => `${v.category} · ${v.subCategory}` },
              { label: 'Year / Variant', get: (v: VehicleDefinition) => `${v.year ?? 'Prototype'} · ${v.variant ?? 'Standard'}` },
              { label: 'Fuel / Energy', get: (v: VehicleDefinition) => v.fuelType },
              { label: '3D Model Status', get: (v: VehicleDefinition) => (v.modelAvailable ? `Ready (${v.assetFormat})` : 'Unavailable') },
              { label: 'Data Accuracy', get: (v: VehicleDefinition) => v.accuracy.toUpperCase() },
              { label: 'Engine / Powertrain', get: (v: VehicleDefinition) => v.specs.powertrain?.engineType || 'Unavailable' },
              { label: 'Drive Type', get: (v: VehicleDefinition) => v.specs.transmission?.driveType || 'Unavailable' },
              { label: 'Max Power', get: (v: VehicleDefinition) => v.specs.performance?.maxPower || 'Unavailable' },
              { label: 'Dimensions / Scale', get: (v: VehicleDefinition) => v.specs.dimensionsWeight?.length || 'Unavailable' },
            ].map((row) => (
              <div className="compare-row" key={row.label}>
                <span className="compare-label">{row.label}</span>
                <span>{row.get(comparedVehicles[0])}</span>
                <span>{row.get(comparedVehicles[1])}</span>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="library-filters">
              <div className="tab-switch" role="group" aria-label="Vehicle category">
                {(['all', 'motorcycle', 'car'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`tab-pill ${categoryFilter === cat ? 'active' : ''}`}
                    onClick={() => {
                      setCategoryFilter(cat);
                      setSubCategoryFilter('all');
                    }}
                  >
                    {cat === 'all' ? 'All' : cat === 'motorcycle' ? 'Motorcycles' : 'Cars'}
                  </button>
                ))}
              </div>

              <div className="library-search">
                <Search size={14} />
                <input
                  type="text"
                  aria-label="Search vehicle library"
                  placeholder="Search make, model, variant..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                aria-label="Filter by sub-category"
                className="vehicle-select compact"
                value={subCategoryFilter}
                onChange={(e) => setSubCategoryFilter(e.target.value)}
              >
                <option value="all">All Subtypes</option>
                {subCategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by manufacturing year"
                className="vehicle-select compact"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="all">All Years</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by fuel type"
                className="vehicle-select compact"
                value={fuelFilter}
                onChange={(e) => setFuelFilter(e.target.value)}
              >
                <option value="all">All Fuels</option>
                {fuels.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort vehicles"
                className="vehicle-select compact"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              >
                <option value="default">Sort: 3D Ready First</option>
                <option value="make">Sort: Manufacturer</option>
                <option value="model">Sort: Model</option>
                <option value="year">Sort: Year</option>
              </select>

              <label className="skeleton-toggle">
                <input
                  type="checkbox"
                  checked={readyOnly}
                  onChange={(e) => setReadyOnly(e.target.checked)}
                />
                <span>3D Ready only</span>
              </label>
            </div>

            {recentVehicles.length > 0 && (
              <div className="recent-strip">
                <span className="eyebrow">
                  <Clock size={11} /> RECENTLY VIEWED:
                </span>
                {recentVehicles.map((rv) => (
                  <button
                    key={rv.id}
                    type="button"
                    className="related-chip"
                    onClick={() => setVehicleId(rv.id)}
                  >
                    {rv.make} {rv.model}
                  </button>
                ))}
              </div>
            )}

            {catalogLoading ? (
              <div className="empty-tree">Loading vehicle catalog...</div>
            ) : filtered.length === 0 ? (
              <div className="empty-tree">
                No vehicles match your selected filters.
              </div>
            ) : (
              <div className="vehicle-cards-grid">
                {filtered.map((v) => {
                  const isActive = v.id === vehicleId;
                  const isCompared = compareIds.includes(v.id);
                  return (
                    <article
                      key={v.id}
                      className={`vehicle-card ${isActive ? 'active' : ''}`}
                    >
                      <div className="vehicle-card-thumb">
                        <div className="vehicle-card-icon">
                          {v.category === 'car' ? <Car size={28} /> : <Bike size={28} />}
                        </div>
                        <span
                          className={`model-pill ${
                            v.modelAvailable ? 'ready' : 'missing'
                          }`}
                        >
                          {v.modelAvailable ? (
                            <>
                              <CheckCircle2 size={11} /> 3D MODEL READY
                            </>
                          ) : (
                            <>
                              <AlertCircle size={11} /> NO 3D ASSET
                            </>
                          )}
                        </span>
                      </div>

                      <div className="vehicle-card-body">
                        <div className="vehicle-card-meta">
                          <span>{v.subCategory.toUpperCase()}</span>
                          <span>{v.year ?? 'PROTOTYPE'}</span>
                        </div>
                        <h4>
                          {v.make} {v.model}
                        </h4>
                        <small className="vehicle-variant">
                          {v.variant ?? 'Standard'} · {v.fuelType}
                        </small>
                        <p>{v.shortDescription || v.accuracyNote}</p>
                        <div className="vehicle-card-specs">
                          <span>
                            Accuracy: <b>{v.accuracy.toUpperCase()}</b>
                          </span>
                          <span>
                            Engine:{' '}
                            <SpecValue value={v.specs.powertrain?.engineType} />
                          </span>
                        </div>
                      </div>

                      <div className="vehicle-card-actions">
                        <button
                          type="button"
                          className={`tool-btn ${isActive ? 'active' : ''}`}
                          onClick={() => setVehicleId(v.id)}
                        >
                          <Box size={13} />{' '}
                          {v.modelAvailable ? 'Open 3D View' : 'Inspect Record'}
                        </button>
                        <button
                          type="button"
                          className={`tool-btn ${isCompared ? 'active' : ''}`}
                          onClick={() => toggleCompare(v.id)}
                        >
                          <Sparkles size={13} />{' '}
                          {isCompared ? 'Selected' : 'Compare'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
