from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.security import client_ip_from_request, decode_access_token, rate_limiter
from ..database.session import get_db
from ..models.db_models import RevokedToken, User


def enforce_rate_limit(request: Request) -> None:
    settings = get_settings()
    ip = client_ip_from_request(request)
    rate_limiter.check(f"api:{ip}", settings.rate_limit_per_minute)


def enforce_auth_rate_limit(request: Request) -> None:
    settings = get_settings()
    ip = client_ip_from_request(request)
    rate_limiter.check(f"auth:{ip}", settings.auth_rate_limit_per_minute)


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> tuple[User, dict]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer token.",
        )

    token = authorization.split(" ", 1)[1].strip()
    claims = decode_access_token(token)
    jti = claims.get("jti")
    sub = claims.get("sub")
    if not jti or not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token.",
        )

    revoked = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
    if revoked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token has been revoked.",
        )

    user = db.query(User).filter(User.id == int(sub)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found.",
        )
    return user, claims


def require_admin_user(
    auth: tuple[User, dict] = Depends(get_current_user),
) -> tuple[User, dict]:
    user, _claims = auth
    if (user.role or "user") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required for this operation.",
        )
    return auth
