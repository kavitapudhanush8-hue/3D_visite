from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    username: str = Field(min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserPublic(BaseModel):
    id: int
    email: str
    username: str
    role: str = "user"


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class VehicleSummary(BaseModel):
    id: str
    category: str
    sub_category: str
    make: str
    model: str
    year: Optional[int] = None
    variant: Optional[str] = None
    fuel_type: str
    country: Optional[str] = None
    display_name: str
    short_description: str
    thumbnail_url: Optional[str] = None
    accuracy: str
    accuracy_note: str
    asset_url: Optional[str] = None
    asset_format: str
    model_available: bool
    is_published: bool
    specs: dict = Field(default_factory=dict)


class VehicleListResponse(BaseModel):
    items: List[VehicleSummary]
    total: int
    limit: int
    offset: int


class AssemblyOut(BaseModel):
    id: int
    vehicle_id: str
    assembly_key: str
    name: str
    parent_assembly_key: Optional[str] = None
    sort_order: int
    description: str


class VehicleVariantOut(BaseModel):
    id: int
    vehicle_id: str
    variant_name: str
    year: Optional[int] = None
    fuel_type: str
    transmission: Optional[str] = None
    is_default: bool


class ReferenceOut(BaseModel):
    id: int
    vehicle_id: str
    title: str
    url: Optional[str] = None
    section: Optional[str] = None
    publisher: Optional[str] = None
    source_type: str
    verified: bool


class ComponentOut(BaseModel):
    id: int
    vehicle_id: str
    assembly_id: Optional[int] = None
    part_key: str
    name: str
    group_name: str
    kind: str
    parent_part_key: Optional[str] = None
    mesh_names: List[str] = Field(default_factory=list)
    description: str
    primary_function: str
    working_principle: str = ""
    physical_position: str = ""
    maintenance_info: str = "Unavailable (OEM service manual required)"
    common_failures: str = "Unavailable (OEM service manual required)"
    safety_precautions: str = "Consult qualified technician and OEM documentation."
    material: str
    material_verified: bool
    accuracy: str
    explode_offset: List[float] = Field(default_factory=lambda: [0.0, 0.35, 0.0])
    related_ids: List[str]
    specifications: List[dict]


class VehicleDetailsResponse(BaseModel):
    vehicle: VehicleSummary
    variants: List[VehicleVariantOut]
    assemblies: List[AssemblyOut]
    references: List[ReferenceOut]
    components: List[ComponentOut]


class PartListResponse(BaseModel):
    items: List[ComponentOut]
    total: int


class AssistantAskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle_id: str = Field(min_length=1, max_length=64)
    part_id: Optional[str] = Field(default=None, max_length=64)
    question: str = Field(min_length=2, max_length=400)


class AssistantCitation(BaseModel):
    title: str
    section: Optional[str] = None
    page: Optional[int] = None
    source_id: Optional[str] = None


class AssistantAskResponse(BaseModel):
    answer: str
    confidence: Literal["supported", "insufficient_evidence", "illustrative_only"]
    sources: List[AssistantCitation]
    disclaimer: str


class VisionAnalysisResponse(BaseModel):
    detected_category: str
    suggested_vehicle_id: Optional[str] = None
    suggested_label: str
    confidence: float
    visible_features: List[str]
    internal_limitation_notice: str
    matched_model_available: bool


class InspectionSessionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=120)
    vehicle_id: str = Field(min_length=1, max_length=64)
    selected_part_id: Optional[str] = Field(default=None, max_length=64)
    visual_mode: Literal["normal", "xray", "blueprint"] = "normal"
    exploded: bool = False
    notes: str = Field(default="", max_length=1000)


class InspectionSessionOut(BaseModel):
    id: int
    title: str
    vehicle_id: str
    selected_part_id: Optional[str] = None
    visual_mode: str
    exploded: bool
    notes: str
    created_at: datetime


class InspectionSessionListResponse(BaseModel):
    items: List[InspectionSessionOut]
    total: int


class AdminVehicleCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=3, max_length=64, pattern=r"^[a-z0-9][a-z0-9-]{1,62}$")
    category: Literal["motorcycle", "car"]
    sub_category: str = Field(default="Concept", min_length=1, max_length=64)
    make: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=120)
    year: Optional[int] = Field(default=None, ge=1885, le=2100)
    variant: Optional[str] = Field(default=None, max_length=120)
    fuel_type: str = Field(default="Unavailable", min_length=1, max_length=40)
    country: Optional[str] = Field(default=None, max_length=80)
    short_description: str = Field(default="", max_length=800)
    accuracy: Literal["verified", "partial", "illustrative", "unavailable"] = "illustrative"
    accuracy_note: str = Field(
        default="Admin-registered entry. Attach verified OEM sources before claiming OEM accuracy.",
        max_length=500,
    )
    specs: dict = Field(default_factory=dict)


class AdminVehicleUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Optional[Literal["motorcycle", "car"]] = None
    sub_category: Optional[str] = Field(default=None, min_length=1, max_length=64)
    make: Optional[str] = Field(default=None, min_length=1, max_length=80)
    model: Optional[str] = Field(default=None, min_length=1, max_length=120)
    year: Optional[int] = Field(default=None, ge=1885, le=2100)
    variant: Optional[str] = Field(default=None, max_length=120)
    fuel_type: Optional[str] = Field(default=None, min_length=1, max_length=40)
    country: Optional[str] = Field(default=None, max_length=80)
    short_description: Optional[str] = Field(default=None, max_length=800)
    accuracy: Optional[Literal["verified", "partial", "illustrative", "unavailable"]] = None
    accuracy_note: Optional[str] = Field(default=None, max_length=500)
    specs: Optional[dict] = None


class AdminComponentUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    part_key: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    name: str = Field(min_length=1, max_length=120)
    group_name: str = Field(default="Powertrain", min_length=1, max_length=80)
    kind: Literal[
        "frame", "wheel", "engine", "body", "suspension", "control", "braking", "electrical"
    ] = "engine"
    parent_part_key: Optional[str] = Field(default=None, max_length=64)
    mesh_names: List[str] = Field(default_factory=list, max_length=20)
    description: str = Field(min_length=1, max_length=1000)
    primary_function: str = Field(min_length=1, max_length=600)
    working_principle: str = Field(default="", max_length=600)
    physical_position: str = Field(default="", max_length=200)
    maintenance_info: str = Field(
        default="Unavailable (OEM service manual required)", max_length=500
    )
    common_failures: str = Field(
        default="Unavailable (OEM service manual required)", max_length=500
    )
    safety_precautions: str = Field(
        default="Consult qualified technician and OEM documentation.", max_length=500
    )
    material: str = Field(default="Unavailable (illustrative)", max_length=120)
    material_verified: bool = False
    accuracy: Literal["verified", "partial", "illustrative", "unavailable"] = "illustrative"
    explode_offset: List[float] = Field(default_factory=lambda: [0.0, 0.35, 0.0], min_length=3, max_length=3)
    related_ids: List[str] = Field(default_factory=list, max_length=20)
    specifications: List[dict] = Field(default_factory=list, max_length=30)


class AdminPublishRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_published: bool = True


class AdminAssetUploadResponse(BaseModel):
    asset_id: int
    vehicle_id: str
    asset_type: str
    file_format: str
    file_url: Optional[str] = None
    file_size_bytes: int
    validation_status: str
    discovered_mesh_names: List[str] = Field(default_factory=list)
    document_chunks_created: int = 0
    notes: str = ""


class AdminUploadRecordOut(BaseModel):
    id: int
    vehicle_id: Optional[str] = None
    asset_type: str
    filename: str
    status: str
    notes: str
    created_at: datetime


class AdminVehicleOut(VehicleSummary):
    component_count: int = 0
    asset_count: int = 0
    document_count: int = 0
