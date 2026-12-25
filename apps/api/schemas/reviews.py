"""Pydantic v2 schemas for moderated customer reviews (emails never exposed publicly)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

ReviewStatus = Literal["pending", "approved", "rejected"]


class PublicReview(BaseModel):
    """Public review projection — strictly excludes email and moderation internals."""

    id: str
    full_name: str
    rating: int = Field(ge=1, le=5)
    review_text: str
    created_at: str


class ReviewListResponse(BaseModel):
    items: list[PublicReview] = Field(default_factory=list)
    total_returned: int = 0
    total_approved: int | None = None
    average_rating: float | None = None
    limit: int
    offset: int
    has_more: bool = False
    next_offset: int | None = None


class ReviewSubmissionRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=254)
    rating: int = Field(ge=1, le=5)
    review_text: str = Field(min_length=10, max_length=1000)
    # Hidden honeypot field — legitimate users leave this empty.
    website: str = Field(default="", max_length=200)


class ReviewSubmissionResponse(BaseModel):
    id: str
    status: ReviewStatus = "approved"
    message: str
    review: PublicReview | None = None


class ReviewModerationRequest(BaseModel):
    status: Literal["approved", "rejected"]


class ReviewModerationResponse(BaseModel):
    id: str
    status: ReviewStatus
    moderated_at: str


class AdminReview(BaseModel):
    """Protected admin-only projection including private email and moderation state."""

    id: str
    full_name: str
    email: str
    rating: int = Field(ge=1, le=5)
    review_text: str
    status: ReviewStatus
    created_at: str
    moderated_at: str | None = None


class AdminReviewListResponse(BaseModel):
    items: list[AdminReview] = Field(default_factory=list)
    status: ReviewStatus
    total_count: int | None = None
    total_returned: int = 0
    limit: int
    offset: int
    has_more: bool = False
    next_offset: int | None = None
