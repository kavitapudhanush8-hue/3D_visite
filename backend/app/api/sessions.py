from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database.session import get_db
from ..models.db_models import InspectionSession, User
from ..schemas.api import (
    InspectionSessionCreate,
    InspectionSessionListResponse,
    InspectionSessionOut,
)
from .deps import enforce_rate_limit, get_current_user

router = APIRouter(prefix="/users/me/sessions", tags=["sessions"])


def _to_out(item: InspectionSession) -> InspectionSessionOut:
    return InspectionSessionOut(
        id=item.id,
        title=item.title,
        vehicle_id=item.vehicle_id,
        selected_part_id=item.selected_part_id,
        visual_mode=item.visual_mode,
        exploded=item.exploded,
        notes=item.notes,
        created_at=item.created_at,
    )


@router.get("", response_model=InspectionSessionListResponse)
def list_my_sessions(
    auth: tuple[User, dict] = Depends(get_current_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> InspectionSessionListResponse:
    user, _claims = auth
    rows = (
        db.query(InspectionSession)
        .filter(InspectionSession.user_id == user.id)
        .order_by(InspectionSession.id.desc())
        .all()
    )
    return InspectionSessionListResponse(
        items=[_to_out(r) for r in rows],
        total=len(rows),
    )


@router.post("", response_model=InspectionSessionOut, status_code=status.HTTP_201_CREATED)
def create_my_session(
    payload: InspectionSessionCreate,
    auth: tuple[User, dict] = Depends(get_current_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> InspectionSessionOut:
    user, _claims = auth
    record = InspectionSession(
        user_id=user.id,
        title=payload.title,
        vehicle_id=payload.vehicle_id,
        selected_part_id=payload.selected_part_id,
        visual_mode=payload.visual_mode,
        exploded=payload.exploded,
        notes=payload.notes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_session(
    session_id: int,
    auth: tuple[User, dict] = Depends(get_current_user),
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> None:
    user, _claims = auth
    record = (
        db.query(InspectionSession)
        .filter(
            InspectionSession.id == session_id,
            InspectionSession.user_id == user.id,
        )
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inspection session not found.",
        )
    db.delete(record)
    db.commit()
