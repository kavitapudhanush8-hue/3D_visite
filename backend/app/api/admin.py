import json
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database.session import get_db
from ..models.db_models import (
    Assembly,
    Component,
    Document,
    DocumentChunk,
    UploadRecord,
    User,
    Vehicle,
    VehicleAsset,
    VehicleVariant,
)
from ..schemas.api import (
    AdminAssetUploadResponse,
    AdminComponentUpsertRequest,
    AdminPublishRequest,
    AdminUploadRecordOut,
    AdminVehicleCreateRequest,
    AdminVehicleOut,
    AdminVehicleUpdateRequest,
    ComponentOut,
)
from ..services.asset_storage import (
    cleanup_vehicle_storage,
    resolve_safe_public_asset,
    store_validated_admin_asset,
    validate_vehicle_slug,
)
from .deps import enforce_rate_limit, require_admin_user
from .vehicles import _to_component_out, _to_vehicle_summary

router = APIRouter(prefix="/admin", tags=["admin"])
assets_router = APIRouter(prefix="/assets", tags=["assets"])


def _to_admin_vehicle_out(db: Session, v: Vehicle) -> AdminVehicleOut:
    summary = _to_vehicle_summary(v)
    return AdminVehicleOut(
        **summary.model_dump(),
        component_count=db.query(Component).filter(Component.vehicle_id == v.id).count(),
        asset_count=db.query(VehicleAsset).filter(VehicleAsset.vehicle_id == v.id).count(),
        document_count=db.query(Document).filter(Document.vehicle_id == v.id).count(),
    )


@router.get("/vehicles", response_model=List[AdminVehicleOut])
def admin_list_vehicles(
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> List[AdminVehicleOut]:
    items = db.query(Vehicle).order_by(Vehicle.updated_at.desc(), Vehicle.model.asc()).all()
    return [_to_admin_vehicle_out(db, v) for v in items]


@router.post("/vehicles", response_model=AdminVehicleOut, status_code=status.HTTP_201_CREATED)
def admin_create_vehicle(
    payload: AdminVehicleCreateRequest,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> AdminVehicleOut:
    existing = db.query(Vehicle).filter(Vehicle.id == payload.id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Vehicle ID '{payload.id}' already exists.",
        )

    display_parts = [p for p in [payload.make.strip(), payload.model.strip(), str(payload.year) if payload.year else ""] if p]
    vehicle = Vehicle(
        id=payload.id,
        category=payload.category,
        sub_category=payload.sub_category.strip(),
        make=payload.make.strip(),
        model=payload.model.strip(),
        year=payload.year,
        variant=payload.variant.strip() if payload.variant else None,
        fuel_type=payload.fuel_type.strip(),
        country=payload.country.strip() if payload.country else None,
        display_name=" ".join(display_parts),
        short_description=payload.short_description.strip(),
        accuracy=payload.accuracy,
        accuracy_note=payload.accuracy_note.strip(),
        asset_url=None,
        asset_format="unavailable",
        model_available=False,
        is_published=False,
        specs_json=json.dumps(payload.specs or {}),
    )
    db.add(vehicle)
    db.flush()

    db.add(
        VehicleVariant(
            vehicle_id=vehicle.id,
            variant_name=payload.variant or "Standard",
            year=payload.year,
            fuel_type=payload.fuel_type,
            is_default=True,
        )
    )
    db.commit()
    db.refresh(vehicle)
    return _to_admin_vehicle_out(db, vehicle)


@router.put("/vehicles/{vehicle_id}", response_model=AdminVehicleOut)
def admin_update_vehicle(
    vehicle_id: str,
    payload: AdminVehicleUpdateRequest,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> AdminVehicleOut:
    validate_vehicle_slug(vehicle_id)
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "specs" in updates:
        vehicle.specs_json = json.dumps(updates.pop("specs") or {})
    for field, value in updates.items():
        setattr(vehicle, field, value.strip() if isinstance(value, str) else value)

    display_parts = [p for p in [vehicle.make, vehicle.model, str(vehicle.year) if vehicle.year else ""] if p]
    vehicle.display_name = " ".join(display_parts)

    db.commit()
    db.refresh(vehicle)
    return _to_admin_vehicle_out(db, vehicle)


@router.delete("/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_vehicle(
    vehicle_id: str,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> Response:
    validate_vehicle_slug(vehicle_id)
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")

    db.delete(vehicle)
    db.commit()
    cleanup_vehicle_storage(vehicle_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/vehicles/{vehicle_id}/publish", response_model=AdminVehicleOut)
def admin_publish_vehicle(
    vehicle_id: str,
    payload: AdminPublishRequest,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> AdminVehicleOut:
    validate_vehicle_slug(vehicle_id)
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")

    if payload.is_published:
        errors: List[str] = []
        if not vehicle.make or not vehicle.model:
            errors.append("Manufacturer and model name are required.")
        if vehicle.model_available and not vehicle.asset_url:
            errors.append("Marked as model_available but no 3D asset URL is linked.")
        if vehicle.accuracy == "verified":
            doc_count = db.query(Document).filter(Document.vehicle_id == vehicle_id).count()
            if doc_count == 0:
                errors.append(
                    "Vehicles marked 'verified' require at least one uploaded technical manual or verified source."
                )
        if errors:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=" ".join(errors),
            )

    vehicle.is_published = payload.is_published
    db.commit()
    db.refresh(vehicle)
    return _to_admin_vehicle_out(db, vehicle)


@router.post("/vehicles/{vehicle_id}/components", response_model=ComponentOut)
def admin_upsert_component(
    vehicle_id: str,
    payload: AdminComponentUpsertRequest,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> ComponentOut:
    validate_vehicle_slug(vehicle_id)
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")

    assembly_key = payload.group_name.lower().replace(" ", "_")
    assembly = (
        db.query(Assembly)
        .filter(Assembly.vehicle_id == vehicle_id, Assembly.assembly_key == assembly_key)
        .first()
    )
    if not assembly:
        assembly = Assembly(
            vehicle_id=vehicle_id,
            assembly_key=assembly_key,
            name=payload.group_name,
            sort_order=db.query(Assembly).filter(Assembly.vehicle_id == vehicle_id).count() + 1,
            description=f"{payload.group_name} assembly",
        )
        db.add(assembly)
        db.flush()

    comp = (
        db.query(Component)
        .filter(Component.vehicle_id == vehicle_id, Component.part_key == payload.part_key)
        .first()
    )
    if not comp:
        comp = Component(
            vehicle_id=vehicle_id,
            part_key=payload.part_key,
        )
        db.add(comp)

    comp.assembly_id = assembly.id
    comp.name = payload.name
    comp.group_name = payload.group_name
    comp.kind = payload.kind
    comp.parent_part_key = payload.parent_part_key
    comp.mesh_names_json = json.dumps(payload.mesh_names or [payload.part_key])
    comp.description = payload.description
    comp.primary_function = payload.primary_function
    comp.working_principle = payload.working_principle
    comp.physical_position = payload.physical_position
    comp.maintenance_info = payload.maintenance_info
    comp.common_failures = payload.common_failures
    comp.safety_precautions = payload.safety_precautions
    comp.material = payload.material
    comp.material_verified = payload.material_verified
    comp.accuracy = payload.accuracy
    comp.explode_offset_json = json.dumps(payload.explode_offset)
    comp.related_ids_json = json.dumps(payload.related_ids)
    comp.specifications_json = json.dumps(payload.specifications)

    db.commit()
    db.refresh(comp)
    return _to_component_out(comp)


@router.delete("/vehicles/{vehicle_id}/components/{part_key}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_component(
    vehicle_id: str,
    part_key: str,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> Response:
    validate_vehicle_slug(vehicle_id)
    comp = (
        db.query(Component)
        .filter(Component.vehicle_id == vehicle_id, Component.part_key == part_key)
        .first()
    )
    if not comp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Component not found.")
    db.delete(comp)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/vehicles/{vehicle_id}/assets", response_model=AdminAssetUploadResponse)
async def admin_upload_vehicle_asset(
    vehicle_id: str,
    asset_type: str = Form(...),
    title: Optional[str] = Form(default=None),
    file: UploadFile = File(...),
    admin_auth: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> AdminAssetUploadResponse:
    admin_user, _claims = admin_auth
    validate_vehicle_slug(vehicle_id)
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")

    stored = await store_validated_admin_asset(vehicle_id, asset_type, file)

    asset_row = VehicleAsset(
        vehicle_id=vehicle_id,
        asset_type=stored.asset_type,
        file_format=stored.file_format,
        file_url=stored.file_url or stored.safe_filename,
        file_size_bytes=stored.file_size_bytes,
        validation_status="validated",
        notes=stored.notes,
    )
    db.add(asset_row)

    db.add(
        UploadRecord(
            user_id=admin_user.id,
            vehicle_id=vehicle_id,
            asset_type=stored.asset_type,
            filename=stored.safe_filename,
            status="validated",
            notes=stored.notes,
        )
    )

    chunks_created = 0
    if stored.asset_type == "image" and stored.file_url:
        vehicle.thumbnail_url = stored.file_url
    elif stored.asset_type == "3d_model" and stored.file_url:
        vehicle.asset_url = stored.file_url
        vehicle.asset_format = stored.file_format
        vehicle.model_available = True
    elif stored.asset_type == "manual":
        doc_id = f"doc-{uuid.uuid4().hex[:12]}"
        doc_title = (title or file.filename or "Uploaded Technical Manual").strip()[:200]
        doc = Document(
            id=doc_id,
            vehicle_id=vehicle_id,
            title=doc_title,
            section="Admin Uploaded Manual",
            source_type="admin_manual",
            verified=True,
        )
        db.add(doc)
        db.flush()
        for idx, chunk_text in enumerate(stored.extracted_text_chunks, start=1):
            db.add(
                DocumentChunk(
                    document_id=doc.id,
                    vehicle_id=vehicle_id,
                    part_key=None,
                    page=idx,
                    content=chunk_text,
                )
            )
            chunks_created += 1

    db.commit()
    db.refresh(asset_row)

    return AdminAssetUploadResponse(
        asset_id=asset_row.id,
        vehicle_id=vehicle_id,
        asset_type=stored.asset_type,
        file_format=stored.file_format,
        file_url=stored.file_url,
        file_size_bytes=stored.file_size_bytes,
        validation_status="validated",
        discovered_mesh_names=stored.discovered_mesh_names,
        document_chunks_created=chunks_created,
        notes=stored.notes,
    )


@router.get("/vehicles/{vehicle_id}/uploads", response_model=List[AdminUploadRecordOut])
def admin_list_vehicle_uploads(
    vehicle_id: str,
    _admin: tuple[User, dict] = Depends(require_admin_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> List[AdminUploadRecordOut]:
    validate_vehicle_slug(vehicle_id)
    rows = (
        db.query(UploadRecord)
        .filter(UploadRecord.vehicle_id == vehicle_id)
        .order_by(UploadRecord.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        AdminUploadRecordOut(
            id=r.id,
            vehicle_id=r.vehicle_id,
            asset_type=r.asset_type,
            filename=r.filename,
            status=r.status,
            notes=r.notes,
            created_at=r.created_at,
        )
        for r in rows
    ]


@assets_router.get("/files/{vehicle_id}/{filename}")
def serve_validated_public_asset(vehicle_id: str, filename: str):
    file_path, media_type = resolve_safe_public_asset(vehicle_id, filename)
    return FileResponse(
        path=file_path,
        media_type=media_type,
        headers={"Content-Disposition": "inline"},
    )
