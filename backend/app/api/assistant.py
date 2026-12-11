from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..ai.rag import answer_component_question
from ..database.session import get_db
from ..models.db_models import AIConversation
from ..schemas.api import AssistantAskRequest, AssistantAskResponse
from .deps import enforce_rate_limit

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.post("/ask", response_model=AssistantAskResponse)
def ask_assistant(
    payload: AssistantAskRequest,
    _: None = Depends(enforce_rate_limit),
    db: Session = Depends(get_db),
) -> AssistantAskResponse:
    response = answer_component_question(
        db=db,
        vehicle_id=payload.vehicle_id,
        part_id=payload.part_id,
        question=payload.question,
    )
    db.add(
        AIConversation(
            vehicle_id=payload.vehicle_id,
            part_key=payload.part_id,
            question=payload.question,
            answer=response.answer,
            confidence=response.confidence,
        )
    )
    db.commit()
    return response
