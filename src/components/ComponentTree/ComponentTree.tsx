import React from 'react';
import {
  Car,
  Bike,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import { getVehicleById } from '../../data/vehicles/catalog';
import { useViewerStore } from '../../store/useViewerStore';

export const ComponentTree: React.FC = () => {
  const vehiclesCatalog = useViewerStore((s) => s.vehiclesCatalog);
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const setLibraryOpen = useViewerStore((s) => s.setLibraryOpen);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const selectPart = useViewerStore((s) => s.selectPart);
  const searchQuery = useViewerStore((s) => s.searchQuery);
  const setSearchQuery = useViewerStore((s) => s.setSearchQuery);
  const openGroups = useViewerStore((s) => s.openGroups);
  const toggleGroup = useViewerStore((s) => s.toggleGroup);
  const hiddenPartIds = useViewerStore((s) => s.hiddenPartIds);
  const isolated = useViewerStore((s) => s.isolated);
  const togglePartVisibility = useViewerStore((s) => s.togglePartVisibility);
  const showAllParts = useViewerStore((s) => s.showAllParts);

  const vehicle = getVehicleById(vehicleId, vehiclesCatalog);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredParts = vehicle.parts.filter((part) => {
    if (!normalizedQuery) return true;
    const haystack = `${part.name} ${part.group} ${part.id} ${part.description}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const groups = Array.from(new Set(vehicle.parts.map((p) => p.group)));

  return (
    <aside className="panel left-panel" aria-label="Vehicle and component tree">
      <div className="panel-head">
        <div>
          <span className="eyebrow">VEHICLE & ASSEMBLY</span>
          <h2>
            Components{' '}
            <span className="count">
              {vehicle.parts.length.toString().padStart(2, '0')}
            </span>
          </h2>
        </div>
        <span className="tiny-icon" aria-hidden="true">
          <Settings2 size={15} />
        </span>
      </div>

      <div className="vehicle-switcher" role="group" aria-label="Select vehicle model">
        <label htmlFor="vehicle-select" className="sr-only">
          Active vehicle
        </label>
        <select
          id="vehicle-select"
          className="vehicle-select"
          value={vehicle.id}
          onChange={(e) => setVehicleId(e.target.value)}
        >
          {vehiclesCatalog.map((v) => (
            <option key={v.id} value={v.id}>
              {v.make} {v.model} ({v.modelAvailable ? v.accuracy : 'catalog only'})
            </option>
          ))}
        </select>
        <div className="vehicle-meta-strip">
          {vehicle.category === 'car' ? <Car size={13} /> : <Bike size={13} />}
          <span>
            {vehicle.subCategory} · {vehicle.fuelType}
          </span>
          <button
            type="button"
            className="parent-link"
            style={{ marginLeft: 'auto' }}
            onClick={() => setLibraryOpen(true)}
          >
            <Layers size={11} /> All
          </button>
        </div>
      </div>

      <div className="searchbox">
        <Search size={15} aria-hidden="true" />
        <label htmlFor="component-search" className="sr-only">
          Search components
        </label>
        <input
          id="component-search"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Find a component..."
        />
        {searchQuery && (
          <button
            type="button"
            className="clear-search"
            aria-label="Clear component search"
            onClick={() => setSearchQuery('')}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {(hiddenPartIds.length > 0 || isolated) && (
        <div className="tree-visibility-bar" role="status">
          <span>
            {isolated
              ? 'Isolation active'
              : `${hiddenPartIds.length} component${hiddenPartIds.length > 1 ? 's' : ''} hidden`}
          </span>
          <button
            type="button"
            className="parent-link"
            onClick={showAllParts}
          >
            Show All
          </button>
        </div>
      )}

      <div className="tree" role="tree" aria-label="Component hierarchy">
        {vehicle.parts.length === 0 ? (
          <div className="empty-tree" role="status">
            No component assembly hierarchy is attached to this catalog entry yet.
          </div>
        ) : filteredParts.length === 0 ? (
          <div className="empty-tree" role="status">
            No components match "{searchQuery}".
          </div>
        ) : (
          groups.map((groupName) => {
            const items = filteredParts.filter((p) => p.group === groupName);
            if (!items.length) return null;
            const isOpen = openGroups.includes(groupName) || Boolean(normalizedQuery);
            return (
              <section className="tree-group" key={groupName}>
                <button
                  type="button"
                  className="group-toggle"
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(groupName)}
                >
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span>{groupName}</span>
                  <em>{items.length}</em>
                </button>
                {isOpen &&
                  items.map((part) => {
                    const isSelected = selectedPartId === part.id;
                    const isHidden = hiddenPartIds.includes(part.id);
                    return (
                      <div
                        key={part.id}
                        className={`part-row-wrap ${isHidden ? 'is-hidden' : ''}`}
                      >
                        <button
                          type="button"
                          role="treeitem"
                          aria-selected={isSelected}
                          className={`part-row ${isSelected ? 'selected' : ''}`}
                          onClick={() => selectPart(part.id)}
                        >
                          <span className="part-dot" aria-hidden="true" />
                          <span>{part.name}</span>
                          {isSelected && (
                            <span className="selected-mark" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="part-vis-btn"
                          aria-label={isHidden ? `Show ${part.name}` : `Hide ${part.name}`}
                          aria-pressed={isHidden}
                          title={isHidden ? `Show ${part.name}` : `Hide ${part.name}`}
                          onClick={() => togglePartVisibility(part.id)}
                        >
                          {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    );
                  })}
              </section>
            );
          })
        )}
      </div>

      <div className="panel-foot">
        <span className="foot-dot" aria-hidden="true" />
        {vehicle.accuracy === 'illustrative'
          ? 'ILLUSTRATIVE CONCEPT MODEL'
          : 'VERIFIED ASSET MAPPED'}
      </div>
    </aside>
  );
};
