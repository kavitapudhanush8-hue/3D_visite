import { VehicleDefinition } from '../../types/vehicle';
import { PROTOTYPE_MOTORCYCLE } from './prototypeMotorcycle';
import { PROTOTYPE_CAR } from './prototypeCar';

export const VEHICLE_CATALOG: VehicleDefinition[] = [
  PROTOTYPE_MOTORCYCLE,
  PROTOTYPE_CAR,
];

export function getVehicleById(vehicleId: string): VehicleDefinition {
  return (
    VEHICLE_CATALOG.find((v) => v.id === vehicleId) ?? PROTOTYPE_MOTORCYCLE
  );
}
