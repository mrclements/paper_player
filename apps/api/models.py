from sqlalchemy import Column, String, Boolean, Integer, Text, ForeignKey, Float, DateTime, Enum, ARRAY
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid
import enum
from datetime import datetime
from .database import Base

class AvailabilityStatus(str, enum.Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"

class SectionType(str, enum.Enum):
    ABSTRACT = "ABSTRACT"
    BODY = "BODY"
    CONCLUSION = "CONCLUSION"

class Paper(Base):
    __tablename__ = "papers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    external_id = Column(String, unique=True, index=True) # OpenAlex ID
    title = Column(String, index=True)
    authors = Column(ARRAY(String))
    venue = Column(String)
    year = Column(Integer)
    abstract_text = Column(Text)
    oa_url = Column(String, nullable=True)
    availability_status = Column(Enum(AvailabilityStatus), default=AvailabilityStatus.CLOSED)
    
    sections = relationship("PaperSection", back_populates="paper")

class PaperSection(Base):
    __tablename__ = "paper_sections"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    paper_id = Column(UUID(as_uuid=True), ForeignKey("papers.id"))
    section_type = Column(Enum(SectionType))
    content = Column(Text)
    order_index = Column(Integer)
    audio_url = Column(String, nullable=True)
    duration_seconds = Column(Integer, default=0)

    paper = relationship("Paper", back_populates="sections")

# Minimal User model for MVP
class User(Base):
    __tablename__ = "users"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True)
    # preferences would be a separate table or JSON column
