import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from ..database.session import get_db
from ..models.db_models import (
    Assembly,
    Component,
    Reference,
    Vehicle,
    VehicleVariant,
)
from ..schemas.api import (
    AssemblyOut,
    ComponentOut,
    PartListResponse,
    ReferenceOut,
    VehicleDetailsResponse,
    VehicleListResponse,
    VehicleSummary,
    VehicleVariantOut,
)
from .deps import enforce_rate_limit

router = APIRouter(tags=["vehicles"])


def _to_vehicle_summary(v: Vehicle) -> VehicleSummary:
    return VehicleSummary(
        id=v.id,
        category=v.category,
        sub_category=v.sub_category or "Concept",
        make=v.make,
        model=v.model,
        year=v.year,
        variant=v.variant,
        fuel_type=v.fuel_type or "Unavailable",
        country=v.country,
        display_name=v.display_name,
        short_description=v.short_description or "",
        thumbnail_url=v.thumbnail_url,
        accuracy=v.accuracy,
        accuracy_note=v.accuracy_note,
        asset_url=v.asset_url,
        asset_format=v.asset_format,
        model_available=bool(v.model_available),
        is_published=bool(v.is_published),
        specs=json.loads(v.specs_json or "{}"),
    )


def _to_component_out(comp: Component) -> ComponentOut:
    return ComponentOut(
        id=comp.id,
        vehicle_id=comp.vehicle_id,
        assembly_id=comp.assembly_id,
        part_key=comp.part_key,
        name=comp.name,
        group_name=comp.group_name,
        kind=comp.kind,
        parent_part_key=comp.parent_part_key,
        mesh_names=json.loads(comp.mesh_names_json or "[]"),
        description=comp.description,
        primary_function=comp.primary_function,
        working_principle=comp.working_principle or "",
        physical_position=comp.physical_position or "",
        maintenance_info=comp.maintenance_info or "Unavailable (OEM service manual required)",
        common_failures=comp.common_failures or "Unavailable (OEM service manual required)",
        safety_precautions=comp.safety_precautions or "Consult qualified technician and OEM documentation.",
        material=comp.material,
        material_verified=comp.material_verified,
        accuracy=comp.accuracy,
        explode_offset=json.loads(comp.explode_offset_json or "[0, 0.35, 0]"),
        related_ids=json.loads(comp.related_ids_json or "[]"),
        specifications=json.loads(comp.specifications_json or "[]"),
    )


@router.get("/vehicles", response_model=VehicleListResponse)
def list_vehicles(
    category: Optional[str] = Query(default=None),
    sub_category: Optional[str] = Query(default=None),
    year: Optional[int] = Query(default=None),
    fuel_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None, max_length=80),
    model_available: Optional[bool] = Query(default=None),
    sort_by: str = Query(default="model", pattern="^(make|model|year)$"),
    sort_dir: str = Query(default="asc", pattern="^(asc|desc)$"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> VehicleListResponse:
    query = db.query(Vehicle).filter(Vehicle.is_published.is_(True))

    if category:
        query = query.filter(Vehicle.category == category.lower())
    if sub_category:
        query = query.filter(Vehicle.sub_category == sub_category)
    if year is not None:
        query = query.filter(Vehicle.year == year)
    if fuel_type:
        query = query.filter(Vehicle.fuel_type == fuel_type)
    if model_available is not None:
        query = query.filter(Vehicle.model_available.is_(model_available))
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Vehicle.make.ilike(pattern),
                Vehicle.model.ilike(pattern),
                Vehicle.variant.ilike(pattern),
                Vehicle.sub_category.ilike(pattern),
            )
        )

    sort_col = {
        "make": Vehicle.make,
        "model": Vehicle.model,
        "year": Vehicle.year,
    }.get(sort_by, Vehicle.model)
    order_fn = desc if sort_dir == "desc" else asc

    total = query.count()
    items = (
        query.order_by(desc(Vehicle.model_available), order_fn(sort_col))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return VehicleListResponse(
        items=[_to_vehicle_summary(v) for v in items],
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
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found."
        )
    return _to_vehicle_summary(v)


@router.get("/vehicles/{vehicle_id}/details", response_model=VehicleDetailsResponse)
def get_vehicle_details(
    vehicle_id: str,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> VehicleDetailsResponse:
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found."
        )
    variants = db.query(VehicleVariant).filter(VehicleVariant.vehicle_id == vehicle_id).all()
    assemblies = (
        db.query(Assembly)
        .filter(Assembly.vehicle_id == vehicle_id)
        .order_by(Assembly.sort_order.asc())
        .all()
    )
    refs = db.query(Reference).filter(Reference.vehicle_id == vehicle_id).all()
    parts = db.query(Component).filter(Component.vehicle_id == vehicle_id).all()

    return VehicleDetailsResponse(
        vehicle=_to_vehicle_summary(v),
        variants=[
            VehicleVariantOut(
                id=vr.id,
                vehicle_id=vr.vehicle_id,
                variant_name=vr.variant_name,
                year=vr.year,
                fuel_type=vr.fuel_type,
                transmission=vr.transmission,
                is_default=vr.is_default,
            )
            for vr in variants
        ],
        assemblies=[
            AssemblyOut(
                id=a.id,
                vehicle_id=a.vehicle_id,
                assembly_key=a.assembly_key,
                name=a.name,
                parent_assembly_key=a.parent_assembly_key,
                sort_order=a.sort_order,
                description=a.description,
            )
            for a in assemblies
        ],
        references=[
            ReferenceOut(
                id=r.id,
                vehicle_id=r.vehicle_id,
                title=r.title,
                url=r.url,
                section=r.section,
                publisher=r.publisher,
                source_type=r.source_type,
                verified=r.verified,
            )
            for r in refs
        ],
        components=[_to_component_out(p) for p in parts],
    )


@router.get("/vehicles/{vehicle_id}/assemblies", response_model=List[AssemblyOut])
def list_vehicle_assemblies(
    vehicle_id: str,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> List[AssemblyOut]:
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found."
        )
    rows = (
        db.query(Assembly)
        .filter(Assembly.vehicle_id == vehicle_id)
        .order_by(Assembly.sort_order.asc())
        .all()
    )
    return [
        AssemblyOut(
            id=a.id,
            vehicle_id=a.vehicle_id,
            assembly_key=a.assembly_key,
            name=a.name,
            parent_assembly_key=a.parent_assembly_key,
            sort_order=a.sort_order,
            description=a.description,
        )
        for a in rows
    ]


@router.get("/vehicles/{vehicle_id}/parts", response_model=PartListResponse)
def list_vehicle_parts(
    vehicle_id: str,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> PartListResponse:
    v = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not v:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found."
        )
    parts = db.query(Component).filter(Component.vehicle_id == vehicle_id).all()
    return PartListResponse(
        items=[_to_component_out(p) for p in parts], total=len(parts)
    )


@router.get("/parts/{part_id}", response_model=ComponentOut)
def get_part(
    part_id: int,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> ComponentOut:
    part = db.query(Component).filter(Component.id == part_id).first()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Component not found."
        )
    return _to_component_out(part)


@router.get("/parts/{part_id}/related", response_model=PartListResponse)
def get_related_parts(
    part_id: int,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> PartListResponse:
    part = db.query(Component).filter(Component.id == part_id).first()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Component not found."
        )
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
    return PartListResponse(
        items=[_to_component_out(p) for p in related], total=len(related)
    )
