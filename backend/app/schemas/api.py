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


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class VehicleSummary(BaseModel):
    id: str
    category: str
    make: str
    model: str
    year: Optional[int] = None
    variant: Optional[str] = None
    display_name: str
    accuracy: str
    accuracy_note: str
    asset_url: Optional[str] = None
    asset_format: str


class VehicleListResponse(BaseModel):
    items: List[VehicleSummary]
    total: int
    limit: int
    offset: int


class ComponentOut(BaseModel):
    id: int
    vehicle_id: str
    part_key: str
    name: str
    group_name: str
    kind: str
    parent_part_key: Optional[str] = None
    description: str
    primary_function: str
    material: str
    material_verified: bool
    accuracy: str
    related_ids: List[str]
    specifications: List[dict]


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
