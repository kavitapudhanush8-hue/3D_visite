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
    category = Column(String(32), nullable=False)
    make = Column(String(80), nullable=False)
    model = Column(String(120), nullable=False)
    year = Column(Integer, nullable=True)
    variant = Column(String(120), nullable=True)
    display_name = Column(String(160), nullable=False)
    accuracy = Column(String(32), nullable=False, default="illustrative")
    accuracy_note = Column(Text, nullable=False)
    asset_url = Column(String(255), nullable=True)
    asset_format = Column(String(32), nullable=False, default="procedural")

    components = relationship(
        "Component", back_populates="vehicle", cascade="all, delete-orphan"
    )
    documents = relationship(
        "Document", back_populates="vehicle", cascade="all, delete-orphan"
    )
    assembly_steps = relationship(
        "AssemblyStep", back_populates="vehicle", cascade="all, delete-orphan"
    )


class Component(Base):
    __tablename__ = "components"
    __table_args__ = (
        UniqueConstraint("vehicle_id", "part_key", name="uq_vehicle_part_key"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    vehicle_id = Column(
        String(64), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    part_key = Column(String(64), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    group_name = Column(String(80), nullable=False)
    kind = Column(String(40), nullable=False)
    parent_part_key = Column(String(64), nullable=True)
    description = Column(Text, nullable=False)
    primary_function = Column(Text, nullable=False)
    material = Column(String(120), nullable=False)
    material_verified = Column(Boolean, default=False, nullable=False)
    accuracy = Column(String(32), default="illustrative", nullable=False)
    related_ids_json = Column(Text, default="[]", nullable=False)
    specifications_json = Column(Text, default="[]", nullable=False)

    vehicle = relationship("Vehicle", back_populates="components")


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
