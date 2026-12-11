import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database.session import get_db
from ..models.db_models import Component, Vehicle
from ..schemas.api import (
    ComponentOut,
    PartListResponse,
    VehicleListResponse,
    VehicleSummary,
)
from .deps import enforce_rate_limit

router = APIRouter(tags=["vehicles"])


def _to_component_out(comp: Component) -> ComponentOut:
    return ComponentOut(
        id=comp.id,
        vehicle_id=comp.vehicle_id,
        part_key=comp.part_key,
        name=comp.name,
        group_name=comp.group_name,
        kind=comp.kind,
        parent_part_key=comp.parent_part_key,
        description=comp.description,
        primary_function=comp.primary_function,
        material=comp.material,
        material_verified=comp.material_verified,
        accuracy=comp.accuracy,
        related_ids=json.loads(comp.related_ids_json or "[]"),
        specifications=json.loads(comp.specifications_json or "[]"),
    )


@router.get("/vehicles", response_model=VehicleListResponse)
def list_vehicles(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> VehicleListResponse:
    total = db.query(Vehicle).count()
    items = db.query(Vehicle).offset(offset).limit(limit).all()
    return VehicleListResponse(
        items=[
            VehicleSummary(
                id=v.id,
                category=v.category,
                make=v.make,
                model=v.model,
                year=v.year,
                variant=v.variant,
                display_name=v.display_name,
                accuracy=v.accuracy,
                accuracy_note=v.accuracy_note,
                asset_url=v.asset_url,
                asset_format=v.asset_format,
            )
            for v in items
        ],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/vehicles/{vehicle_id}", response_model=VehicleSummary)
def get_vehicle(
    vehicle_id: str,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> VehicleSummary:
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    return VehicleSummary(
        id=v.id,
        category=v.category,
        make=v.make,
        model=v.model,
        year=v.year,
        variant=v.variant,
        display_name=v.display_name,
        accuracy=v.accuracy,
        accuracy_note=v.accuracy_note,
        asset_url=v.asset_url,
        asset_format=v.asset_format,
    )


@router.get("/vehicles/{vehicle_id}/parts", response_model=PartListResponse)
def list_vehicle_parts(
    vehicle_id: str,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> PartListResponse:
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    parts = db.query(Component).filter(Component.vehicle_id == vehicle_id).all()
    return PartListResponse(items=[_to_component_out(p) for p in parts], total=len(parts))


@router.get("/parts/{part_id}", response_model=ComponentOut)
def get_part(
    part_id: int,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> ComponentOut:
    part = db.query(Component).filter(Component.id == part_id).first()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Component not found.")
    return _to_component_out(part)


@router.get("/parts/{part_id}/related", response_model=PartListResponse)
def get_related_parts(
    part_id: int,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> PartListResponse:
    part = db.query(Component).filter(Component.id == part_id).first()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Component not found.")
    related_keys = json.loads(part.related_ids_json or "[]")
    if not related_keys:
        return PartListResponse(items=[], total=0)
    related = (
        db.query(Component)
        .filter(
            Component.vehicle_id == part.vehicle_id,
            Component.part_key.in_(related_keys),
        )
        .all()
    )
    return PartListResponse(items=[_to_component_out(p) for p in related], total=len(related))
