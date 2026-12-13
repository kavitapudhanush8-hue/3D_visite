from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from ..database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    username = Column(String(64), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(24), nullable=False, default="user")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    sessions = relationship(
        "InspectionSession", back_populates="user", cascade="all, delete-orphan"
    )


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True)
    jti = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(String(64), primary_key=True)
    category = Column(String(32), nullable=False, index=True)
    sub_category = Column(String(64), nullable=False, default="Concept", index=True)
    make = Column(String(80), nullable=False, index=True)
    model = Column(String(120), nullable=False, index=True)
    year = Column(Integer, nullable=True, index=True)
    variant = Column(String(120), nullable=True)
    fuel_type = Column(String(40), nullable=False, default="Unavailable", index=True)
    country = Column(String(80), nullable=True)
    display_name = Column(String(160), nullable=False)
    short_description = Column(Text, nullable=False, default="")
    thumbnail_url = Column(String(255), nullable=True)
    accuracy = Column(String(32), nullable=False, default="illustrative")
    accuracy_note = Column(Text, nullable=False)
    asset_url = Column(String(255), nullable=True)
    asset_format = Column(String(32), nullable=False, default="procedural")
    model_available = Column(Boolean, nullable=False, default=False)
    is_published = Column(Boolean, nullable=False, default=True)
    specs_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=True)
    updated_at = Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=True
    )

    variants = relationship(
        "VehicleVariant", back_populates="vehicle", cascade="all, delete-orphan"
    )
    specifications = relationship(
        "VehicleSpecification", back_populates="vehicle", cascade="all, delete-orphan"
    )
    assemblies = relationship(
        "Assembly", back_populates="vehicle", cascade="all, delete-orphan"
    )
    components = relationship(
        "Component", back_populates="vehicle", cascade="all, delete-orphan"
    )
    assets = relationship(
        "VehicleAsset", back_populates="vehicle", cascade="all, delete-orphan"
    )
    documents = relationship(
        "Document", back_populates="vehicle", cascade="all, delete-orphan"
    )
    references = relationship(
        "Reference", back_populates="vehicle", cascade="all, delete-orphan"
    )
    assembly_steps = relationship(
        "AssemblyStep", back_populates="vehicle", cascade="all, delete-orphan"
    )


class VehicleVariant(Base):
    __tablename__ = "vehicle_variants"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    variant_name = Column(String(120), nullable=False)
    year = Column(Integer, nullable=True)
    fuel_type = Column(String(40), nullable=False, default="Unavailable")
    transmission = Column(String(120), nullable=True)
    is_default = Column(Boolean, nullable=False, default=False)

    vehicle = relationship("Vehicle", back_populates="variants")


class VehicleSpecification(Base):
    __tablename__ = "vehicle_specifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    section = Column(String(48), nullable=False, index=True)
    spec_key = Column(String(64), nullable=False)
    label = Column(String(120), nullable=False)
    value = Column(String(255), nullable=False)
    unit = Column(String(40), nullable=True)
    accuracy = Column(String(32), nullable=False, default="unavailable")
    reference_id = Column(Integer, ForeignKey("references.id", ondelete="SET NULL"), nullable=True)

    vehicle = relationship("Vehicle", back_populates="specifications")


class Assembly(Base):
    __tablename__ = "assemblies"
    __table_args__ = (
        UniqueConstraint("vehicle_id", "assembly_key", name="uq_vehicle_assembly_key"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assembly_key = Column(String(64), nullable=False)
    name = Column(String(120), nullable=False)
    parent_assembly_key = Column(String(64), nullable=True)
    sort_order = Column(Integer, nullable=False, default=0)
    description = Column(Text, nullable=False, default="")

    vehicle = relationship("Vehicle", back_populates="assemblies")
    components = relationship("Component", back_populates="assembly")


class Component(Base):
    __tablename__ = "components"
    __table_args__ = (
        UniqueConstraint("vehicle_id", "part_key", name="uq_vehicle_part_key"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assembly_id = Column(
        Integer, ForeignKey("assemblies.id", ondelete="SET NULL"), nullable=True, index=True
    )
    part_key = Column(String(64), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    group_name = Column(String(80), nullable=False)
    kind = Column(String(40), nullable=False)
    parent_part_key = Column(String(64), nullable=True)
    mesh_names_json = Column(Text, default="[]", nullable=False)
    description = Column(Text, nullable=False)
    primary_function = Column(Text, nullable=False)
    working_principle = Column(Text, default="", nullable=False)
    physical_position = Column(String(200), default="", nullable=False)
    maintenance_info = Column(Text, default="Unavailable (OEM service manual required)", nullable=False)
    common_failures = Column(Text, default="Unavailable (OEM service manual required)", nullable=False)
    safety_precautions = Column(Text, default="Consult qualified technician and OEM documentation.", nullable=False)
    material = Column(String(120), nullable=False)
    material_verified = Column(Boolean, default=False, nullable=False)
    accuracy = Column(String(32), default="illustrative", nullable=False)
    explode_offset_json = Column(Text, default="[0, 0.35, 0]", nullable=False)
    related_ids_json = Column(Text, default="[]", nullable=False)
    specifications_json = Column(Text, default="[]", nullable=False)

    vehicle = relationship("Vehicle", back_populates="components")
    assembly = relationship("Assembly", back_populates="components")
    spec_rows = relationship(
        "ComponentSpecification", back_populates="component", cascade="all, delete-orphan"
    )
    assets = relationship(
        "ComponentAsset", back_populates="component", cascade="all, delete-orphan"
    )


class ComponentSpecification(Base):
    __tablename__ = "component_specifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    component_id = Column(
        Integer, ForeignKey("components.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label = Column(String(120), nullable=False)
    value = Column(String(255), nullable=False)
    unit = Column(String(40), nullable=True)
    verified = Column(Boolean, nullable=False, default=False)
    reference_id = Column(Integer, ForeignKey("references.id", ondelete="SET NULL"), nullable=True)

    component = relationship("Component", back_populates="spec_rows")


class ComponentRelationship(Base):
    __tablename__ = "component_relationships"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_part_key = Column(String(64), nullable=False, index=True)
    target_part_key = Column(String(64), nullable=False, index=True)
    relationship_type = Column(String(48), nullable=False, default="connected_to")


class VehicleAsset(Base):
    __tablename__ = "vehicle_assets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    asset_type = Column(String(32), nullable=False)  # 3d_model | image | manual
    file_format = Column(String(24), nullable=False)
    file_url = Column(String(255), nullable=False)
    file_size_bytes = Column(Integer, nullable=True)
    validation_status = Column(String(32), nullable=False, default="validated")
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    vehicle = relationship("Vehicle", back_populates="assets")


class ComponentAsset(Base):
    __tablename__ = "component_assets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    component_id = Column(
        Integer, ForeignKey("components.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mesh_node_id = Column(String(120), nullable=False)
    asset_url = Column(String(255), nullable=True)

    component = relationship("Component", back_populates="assets")


class Reference(Base):
    __tablename__ = "references"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = Column(String(200), nullable=False)
    url = Column(String(255), nullable=True)
    section = Column(String(160), nullable=True)
    publisher = Column(String(120), nullable=True)
    source_type = Column(String(48), nullable=False, default="illustrative")
    verified = Column(Boolean, nullable=False, default=False)

    vehicle = relationship("Vehicle", back_populates="references")


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(64), primary_key=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = Column(String(200), nullable=False)
    section = Column(String(160), nullable=True)
    source_type = Column(String(64), nullable=False, default="reference")
    verified = Column(Boolean, default=False, nullable=False)

    vehicle = relationship("Vehicle", back_populates="documents")
    chunks = relationship(
        "DocumentChunk", back_populates="document", cascade="all, delete-orphan"
    )


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    document_id = Column(
        String(64), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    vehicle_id = Column(String(64), nullable=False, index=True)
    part_key = Column(String(64), nullable=True, index=True)
    page = Column(Integer, nullable=True)
    content = Column(Text, nullable=False)

    document = relationship("Document", back_populates="chunks")


class AssemblyStep(Base):
    __tablename__ = "assembly_steps"

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    step_number = Column(Integer, nullable=False)
    part_key = Column(String(64), nullable=False)
    title = Column(String(160), nullable=False)
    description = Column(Text, nullable=False)
    parent_part_key = Column(String(64), nullable=True)
    verified = Column(Boolean, default=False, nullable=False)

    vehicle = relationship("Vehicle", back_populates="assembly_steps")


class InspectionSession(Base):
    __tablename__ = "inspection_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = Column(String(120), nullable=False)
    vehicle_id = Column(String(64), nullable=False)
    selected_part_id = Column(String(64), nullable=True)
    visual_mode = Column(String(32), default="normal", nullable=False)
    exploded = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="sessions")


class UploadRecord(Base):
    __tablename__ = "upload_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    vehicle_id = Column(String(64), nullable=True, index=True)
    asset_type = Column(String(32), nullable=False)
    filename = Column(String(200), nullable=False)
    status = Column(String(32), nullable=False, default="validated")
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class AIConversation(Base):
    __tablename__ = "ai_conversations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    vehicle_id = Column(String(64), nullable=False)
    part_key = Column(String(64), nullable=True)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    confidence = Column(String(40), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
