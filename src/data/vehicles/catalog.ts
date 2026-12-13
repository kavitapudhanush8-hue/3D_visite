import { VehicleDefinition } from '../../types/vehicle';
import { PROTOTYPE_MOTORCYCLE } from './prototypeMotorcycle';
import { PROTOTYPE_CAR } from './prototypeCar';

export const VEHICLE_CATALOG: VehicleDefinition[] = [
  PROTOTYPE_MOTORCYCLE,
  PROTOTYPE_CAR,
];

export function getVehicleById(
  vehicleId: string,
  catalog: VehicleDefinition[] = VEHICLE_CATALOG
): VehicleDefinition {
  return (
    catalog.find((v) => v.id === vehicleId) ??
    VEHICLE_CATALOG.find((v) => v.id === vehicleId) ??
    PROTOTYPE_MOTORCYCLE
  );
}
