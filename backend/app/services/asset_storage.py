import json
import re
import shutil
import struct
import tempfile
import uuid
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from ..core.config import get_settings

VEHICLE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,62}$")
SAFE_ASSET_FILE_RE = re.compile(r"^[a-f0-9]{32}\.(jpg|jpeg|png|webp|glb|gltf)$")

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}

MODEL_EXTENSIONS = {".glb", ".gltf"}
MODEL_MIMES = {
    "model/gltf-binary",
    "model/gltf+json",
    "application/octet-stream",
    "application/json",
    "",
}

PDF_EXTENSIONS = {".pdf"}
PDF_MIMES = {"application/pdf", "application/octet-stream", ""}


@dataclass
class ValidatedUploadResult:
    asset_type: str
    file_format: str
    safe_filename: str
    stored_path: Path
    file_url: Optional[str]
    file_size_bytes: int
    discovered_mesh_names: List[str]
    extracted_text_chunks: List[str]
    notes: str


def _uploads_root() -> Path:
    settings = get_settings()
    root = Path(settings.upload_storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def validate_vehicle_slug(vehicle_id: str) -> str:
    if not VEHICLE_ID_RE.match(vehicle_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid vehicle identifier format.",
        )
    return vehicle_id


def _detect_image_magic(data: bytes) -> str:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Image bytes do not match JPEG, PNG, or WebP signatures.",
    )


def _validate_gltf_json_payload(payload: dict) -> Tuple[List[str], List[str]]:
    if not isinstance(payload, dict) or not isinstance(payload.get("asset"), dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid glTF structure: missing top-level 'asset' metadata.",
        )
    version = str(payload["asset"].get("version", ""))
    if not version.startswith("2"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported glTF version; glTF 2.0 is required.",
        )

    warnings: List[str] = []
    # Block untrusted external URIs / path traversal inside buffer or image references
    for section_key in ("buffers", "images"):
        entries = payload.get(section_key) or []
        if not isinstance(entries, list):
            continue
        for item in entries:
            if not isinstance(item, dict):
                continue
            uri = str(item.get("uri") or "").strip()
            if not uri:
                continue
            lower = uri.lower()
            if lower.startswith("http://") or lower.startswith("https://") or ".." in uri or uri.startswith("/"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="glTF assets containing external URLs or path traversal buffer URIs are rejected.",
                )

    names: List[str] = []
    seen = set()
    for list_key in ("nodes", "meshes"):
        for item in payload.get(list_key) or []:
            if isinstance(item, dict) and isinstance(item.get("name"), str):
                clean = item["name"].strip()
                if clean and clean not in seen and len(names) < 250:
                    seen.add(clean)
                    names.append(clean)
    return names, warnings


def _inspect_glb_bytes(raw: bytes) -> List[str]:
    if len(raw) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="GLB file is truncated or too small.",
        )
    magic, version, declared_length = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid GLB header; expected binary glTF 2.0.",
        )
    if declared_length > len(raw):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="GLB declared byte length exceeds actual file size.",
        )
    chunk_len, chunk_type = struct.unpack_from("<II", raw, 12)
    # 0x4E4F534A == 'JSON'
    if chunk_type != 0x4E4F534A or chunk_len <= 0 or 20 + chunk_len > len(raw):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="GLB file is missing a valid JSON header chunk.",
        )
    try:
        json_bytes = raw[20 : 20 + chunk_len]
        payload = json.loads(json_bytes.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="GLB JSON chunk could not be decoded.",
        ) from exc
    names, _warnings = _validate_gltf_json_payload(payload)
    return names


def _extract_safe_pdf_chunks(raw: bytes, fallback_title: str) -> List[str]:
    text_fragments: List[str] = []

    # Best-effort decompression of simple uncompressed or FlateDecode text blocks without executing PDF scripts.
    for match in re.finditer(rb"\(([^()]{4,240})\)\s*Tj", raw):
        snippet = match.group(1).decode("latin-1", errors="ignore")
        cleaned = re.sub(r"[^a-zA-Z0-9.,:;/%()\-+ ]+", " ", snippet).strip()
        if len(cleaned) >= 6:
            text_fragments.append(cleaned)
        if len(text_fragments) >= 40:
            break

    if not text_fragments:
        for stream_match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", raw, re.DOTALL):
            blob = stream_match.group(1)
            if len(blob) > 250_000:
                continue
            try:
                decompressed = zlib.decompress(blob)
            except zlib.error:
                continue
            for tj in re.finditer(rb"\(([^()]{4,240})\)\s*Tj", decompressed):
                snippet = tj.group(1).decode("latin-1", errors="ignore")
                cleaned = re.sub(r"[^a-zA-Z0-9.,:;/%()\-+ ]+", " ", snippet).strip()
                if len(cleaned) >= 6:
                    text_fragments.append(cleaned)
                if len(text_fragments) >= 40:
                    break
            if len(text_fragments) >= 40:
                break

    if not text_fragments:
        return [
            f"Admin-uploaded technical manual '{fallback_title}'. Binary PDF verified (%PDF header); text layer requires manual OCR or JSON chunk attachment for detailed search."
        ]

    combined = " ".join(text_fragments)
    chunks: List[str] = []
    step = 650
    for start in range(0, min(len(combined), 6500), step):
        piece = combined[start : start + step].strip()
        if piece:
            chunks.append(piece)
    return chunks


async def store_validated_admin_asset(
    vehicle_id: str, asset_type: str, file: UploadFile
) -> ValidatedUploadResult:
    settings = get_settings()
    safe_vehicle_id = validate_vehicle_slug(vehicle_id)

    orig_name = Path(file.filename or "").name
    ext = Path(orig_name).suffix.lower()
    mime = (file.content_type or "").lower()

    if asset_type == "image":
        if ext not in IMAGE_EXTENSIONS or mime not in IMAGE_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Allowed: JPG, JPEG, PNG, WebP.",
            )
        raw = await file.read(settings.max_image_upload_bytes + 1)
        if not raw or len(raw) > settings.max_image_upload_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE
                if raw
                else status.HTTP_400_BAD_REQUEST,
                detail=f"Image must be non-empty and at most {settings.max_image_upload_mb} MB.",
            )
        detected_ext = _detect_image_magic(raw)
        with tempfile.NamedTemporaryFile(delete=False) as tmp:
            tmp_path = Path(tmp.name)
            tmp.write(raw)
        try:
            with Image.open(tmp_path) as img:
                img.verify()
            with Image.open(tmp_path) as img:
                width, height = img.size
                if width <= 0 or height <= 0 or width * height > 40_000_000:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Image dimensions exceed safe bounds.",
                    )
        except HTTPException:
            raise
        except (UnidentifiedImageError, OSError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Corrupted or invalid image file.",
            ) from exc
        finally:
            if tmp_path.exists():
                tmp_path.unlink()

        safe_filename = f"{uuid.uuid4().hex}.{detected_ext}"
        dest_dir = (_uploads_root() / safe_vehicle_id).resolve()
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_path = (dest_dir / safe_filename).resolve()
        if dest_path.parent != dest_dir:
            raise HTTPException(status_code=400, detail="Invalid upload path.")
        dest_path.write_bytes(raw)

        return ValidatedUploadResult(
            asset_type="image",
            file_format=detected_ext,
            safe_filename=safe_filename,
            stored_path=dest_path,
            file_url=f"/api/assets/files/{safe_vehicle_id}/{safe_filename}",
            file_size_bytes=len(raw),
            discovered_mesh_names=[],
            extracted_text_chunks=[],
            notes=f"Validated {detected_ext.upper()} image ({len(raw)} bytes).",
        )

    if asset_type == "3d_model":
        if ext not in MODEL_EXTENSIONS or mime not in MODEL_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported 3D model format. Allowed: .glb, .gltf.",
            )
        raw = await file.read(settings.max_model_asset_bytes + 1)
        if not raw or len(raw) > settings.max_model_asset_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE
                if raw
                else status.HTTP_400_BAD_REQUEST,
                detail=f"3D asset must be non-empty and at most {settings.max_model_asset_mb} MB.",
            )
        if ext == ".glb":
            discovered_names = _inspect_glb_bytes(raw)
            fmt = "glb"
        else:
            try:
                gltf_payload = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid glTF JSON file.",
                ) from exc
            discovered_names, _ = _validate_gltf_json_payload(gltf_payload)
            fmt = "gltf"

        safe_filename = f"{uuid.uuid4().hex}.{fmt}"
        dest_dir = (_uploads_root() / safe_vehicle_id).resolve()
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_path = (dest_dir / safe_filename).resolve()
        if dest_path.parent != dest_dir:
            raise HTTPException(status_code=400, detail="Invalid upload path.")
        dest_path.write_bytes(raw)

        return ValidatedUploadResult(
            asset_type="3d_model",
            file_format=fmt,
            safe_filename=safe_filename,
            stored_path=dest_path,
            file_url=f"/api/assets/files/{safe_vehicle_id}/{safe_filename}",
            file_size_bytes=len(raw),
            discovered_mesh_names=discovered_names,
            extracted_text_chunks=[],
            notes=f"Validated {fmt.upper()} 3D asset ({len(discovered_names)} named nodes).",
        )

    if asset_type == "manual":
        if ext not in PDF_EXTENSIONS or mime not in PDF_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported manual format. Allowed: .pdf.",
            )
        raw = await file.read(settings.max_pdf_upload_bytes + 1)
        if not raw or len(raw) > settings.max_pdf_upload_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE
                if raw
                else status.HTTP_400_BAD_REQUEST,
                detail=f"PDF manual must be non-empty and at most {settings.max_pdf_upload_mb} MB.",
            )
        if not raw.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file bytes do not start with a valid %PDF- header.",
            )

        safe_filename = f"{uuid.uuid4().hex}.pdf"
        dest_dir = (_uploads_root() / safe_vehicle_id).resolve()
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_path = (dest_dir / safe_filename).resolve()
        if dest_path.parent != dest_dir:
            raise HTTPException(status_code=400, detail="Invalid upload path.")
        dest_path.write_bytes(raw)

        chunks = _extract_safe_pdf_chunks(raw, orig_name or "Technical Manual")
        return ValidatedUploadResult(
            asset_type="manual",
            file_format="pdf",
            safe_filename=safe_filename,
            stored_path=dest_path,
            file_url=None,  # Keep raw PDFs non-public; expose indexed text chunks safely via RAG
            file_size_bytes=len(raw),
            discovered_mesh_names=[],
            extracted_text_chunks=chunks,
            notes=f"Validated PDF manual ({len(chunks)} text chunks indexed).",
        )

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported asset_type. Allowed: image, 3d_model, manual.",
    )


def resolve_safe_public_asset(vehicle_id: str, filename: str) -> Tuple[Path, str]:
    safe_vehicle = validate_vehicle_slug(vehicle_id)
    if not SAFE_ASSET_FILE_RE.match(filename):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found."
        )
    root = _uploads_root()
    candidate = (root / safe_vehicle / filename).resolve()
    if not candidate.is_relative_to(root) or not candidate.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found."
        )

    ext = candidate.suffix.lower()
    media_map = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
    }
    media_type = media_map.get(ext)
    if not media_type:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found.")
    return candidate, media_type


def cleanup_vehicle_storage(vehicle_id: str) -> None:
    if not VEHICLE_ID_RE.match(vehicle_id):
        return
    root = _uploads_root()
    target = (root / vehicle_id).resolve()
    if target.is_relative_to(root) and target.is_dir():
        shutil.rmtree(target, ignore_errors=True)
