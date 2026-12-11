from fastapi import APIRouter, Depends, File, UploadFile

from ..schemas.api import VisionAnalysisResponse
from ..vision.analyzer import analyze_uploaded_vehicle_photo
from .deps import enforce_rate_limit

router = APIRouter(prefix="/vision", tags=["vision"])


@router.post("/analyze", response_model=VisionAnalysisResponse)
async def analyze_photo(
    file: UploadFile = File(...),
    _: None = Depends(enforce_rate_limit),
) -> VisionAnalysisResponse:
    return await analyze_uploaded_vehicle_photo(file)
