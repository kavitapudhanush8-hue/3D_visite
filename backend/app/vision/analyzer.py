import os
import tempfile
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from ..core.config import get_settings
from ..schemas.api import VisionAnalysisResponse

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def _check_magic_bytes(data: bytes) -> str:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Uploaded file bytes do not match a supported JPEG, PNG, or WebP image.",
    )


def _inspect_image_geometry(temp_path: Path) -> Tuple[int, int]:
    try:
        with Image.open(temp_path) as img:
            img.verify()
        with Image.open(temp_path) as img:
            width, height = img.size
            if width <= 0 or height <= 0 or width * height > 40_000_000:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Image dimensions are outside safe processing bounds.",
                )
            return width, height
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        ) from exc


async def analyze_uploaded_vehicle_photo(file: UploadFile) -> VisionAnalysisResponse:
    settings = get_settings()

    filename = Path(file.filename or "").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed: .jpg, .jpeg, .png, .webp.",
        )

    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported MIME type. Allowed: image/jpeg, image/png, image/webp.",
        )

    raw = await file.read(settings.max_image_upload_bytes + 1)
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image is empty.",
        )
    if len(raw) > settings.max_image_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Image exceeds {settings.max_image_upload_mb} MB limit.",
        )

    detected_fmt = _check_magic_bytes(raw)
    safe_name = f"{uuid.uuid4().hex}.{detected_fmt}"
    temp_dir = Path(tempfile.gettempdir()) / "vehicle_xray_uploads"
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = (temp_dir / safe_name).resolve()

    if temp_path.parent != temp_dir.resolve():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file path.",
        )

    try:
        temp_path.write_bytes(raw)
        width, height = _inspect_image_geometry(temp_path)
    finally:
        if temp_path.exists():
            os.remove(temp_path)

    # Heuristic baseline when no trained vehicle classifier checkpoint is attached.
    aspect_ratio = width / max(height, 1)
    if aspect_ratio >= 1.45:
        category = "car"
        suggested_id = "proto-ev-coupe-v1"
        suggested_label = "Electric Coupe Concept (Illustrative 4-wheel match)"
        confidence = 0.42
        features = [
            f"Landscape silhouette ({width}x{height})",
            "Wide horizontal wheelbase framing",
        ]
    else:
        category = "motorcycle"
        suggested_id = "proto-street-bike-v1"
        suggested_label = "Street Motorcycle Prototype (Illustrative 2-wheel match)"
        confidence = 0.46
        features = [
            f"Compact profile framing ({width}x{height})",
            "Heuristic two-wheel silhouette baseline",
        ]

    return VisionAnalysisResponse(
        detected_category=category,
        suggested_vehicle_id=suggested_id,
        suggested_label=suggested_label,
        confidence=confidence,
        visible_features=features,
        internal_limitation_notice=(
            "Visible-feature heuristic only (no OEM vision model weights loaded). "
            "An exterior photograph cannot reveal hidden internal assemblies; please "
            "confirm before loading any 3D model."
        ),
        matched_model_available=True,
    )
