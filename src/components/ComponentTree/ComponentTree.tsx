import React from 'react';
import {
  Car,
  Bike,
  ChevronDown,
  ChevronRight,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import { getVehicleById, VEHICLE_CATALOG } from '../../data/vehicles/catalog';
import { useViewerStore } from '../../store/useViewerStore';

export const ComponentTree: React.FC = () => {
  const vehicleId = useViewerStore((s) => s.vehicleId);
  const setVehicleId = useViewerStore((s) => s.setVehicleId);
  const selectedPartId = useViewerStore((s) => s.selectedPartId);
  const selectPart = useViewerStore((s) => s.selectPart);
  const searchQuery = useViewerStore((s) => s.searchQuery);
  const setSearchQuery = useViewerStore((s) => s.setSearchQuery);
  const openGroups = useViewerStore((s) => s.openGroups);
  const toggleGroup = useViewerStore((s) => s.toggleGroup);

  const vehicle = getVehicleById(vehicleId);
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
          {VEHICLE_CATALOG.map((v) => (
            <option key={v.id} value={v.id}>
              {v.category === 'motorcycle' ? 'Motorcycle' : 'Car'} — {v.model} (
              {v.accuracy})
            </option>
          ))}
        </select>
        <div className="vehicle-meta-strip">
          {vehicle.category === 'car' ? <Car size={13} /> : <Bike size={13} />}
          <span>
            {vehicle.make} · {vehicle.variant ?? 'Standard'}
          </span>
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

      <div className="tree" role="tree" aria-label="Component hierarchy">
        {filteredParts.length === 0 ? (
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
                    return (
                      <button
                        type="button"
                        key={part.id}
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
