"""Request/response models for the auth and account endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=256)
    # DPDP Act consent — required at signup, not an afterthought.
    consent_given: bool
    consent_version: str

    @field_validator("consent_given")
    @classmethod
    def _consent_must_be_true(cls, v: bool) -> bool:
        if not v:
            raise ValueError("consent_given must be true to create an account")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetRequestRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=10, max_length=256)


class UserPublic(BaseModel):
    id: uuid.UUID
    email: EmailStr
    is_active: bool
    email_verified: bool
    is_admin: bool
    created_at: datetime
    # Public attribution for community screens (Prompt 17 Slice C /
    # app/services/handle.py) -- None until the user sets one.
    handle: str | None = None

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    message: str
