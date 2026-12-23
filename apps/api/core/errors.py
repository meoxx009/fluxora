import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from schemas.error import ErrorDetail, ErrorResponse

logger = logging.getLogger("fluxora.api")


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    payload = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=payload.model_dump())


def register_exception_handlers(app: FastAPI) -> None:
    """Attach consistent JSON error handlers that never leak internals or user data."""

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        _request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return _error_response(
            status_code=exc.status_code,
            code="http_error",
            message=message,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        # Summarize invalid field locations without echoing raw values (RULES.md #33).
        fields = [
            ".".join(str(part) for part in err.get("loc", []))
            for err in exc.errors()
        ]
        summary = (
            f"Invalid request fields: {', '.join(fields)}."
            if fields
            else "Invalid request parameters."
        )
        return _error_response(
            status_code=422,
            code="validation_error",
            message=summary,
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request,
        exc: Exception,
    ) -> JSONResponse:
        # Log exception type only to avoid leaking secrets or personal data.
        logger.error("Unhandled exception: %s", type(exc).__name__)
        return _error_response(
            status_code=500,
            code="internal_error",
            message="An unexpected error occurred.",
        )
