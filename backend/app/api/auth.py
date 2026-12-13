from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.security import create_access_token, hash_password, verify_password
from ..database.session import get_db
from ..models.db_models import RevokedToken, User
from ..schemas.api import AuthResponse, LoginRequest, RegisterRequest, UserPublic
from .deps import enforce_auth_rate_limit, get_current_user

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    _: None = Depends(enforce_auth_rate_limit),
    db: Session = Depends(get_db),
) -> AuthResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to register with the provided credentials.",
        )

    settings = get_settings()
    assigned_role = (
        "admin" if payload.email.lower() in settings.admin_email_list else "user"
    )
    user = User(
        email=payload.email.lower(),
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=assigned_role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    settings = get_settings()
    if user.email.lower() in settings.admin_email_list and user.role != "admin":
        user.role = "admin"
        db.commit()
        db.refresh(user)

    token, _jti, _exp = create_access_token(user.id, user.email)
    return AuthResponse(
        access_token=token,
        user=UserPublic(
            id=user.id,
            email=user.email,
            username=user.username,
            role=user.role or "user",
        ),
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    _: None = Depends(enforce_auth_rate_limit),
    db: Session = Depends(get_db),
) -> AuthResponse:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    settings = get_settings()
    if user.email.lower() in settings.admin_email_list and user.role != "admin":
        user.role = "admin"
        db.commit()
        db.refresh(user)

    token, _jti, _exp = create_access_token(user.id, user.email)
    return AuthResponse(
        access_token=token,
        user=UserPublic(
            id=user.id,
            email=user.email,
            username=user.username,
            role=user.role or "user",
        ),
    )


@router.post("/logout")
def logout(
    auth: tuple[User, dict] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    _user, claims = auth
    jti = claims["jti"]
    exp_ts = claims.get("exp", int(datetime.now(timezone.utc).timestamp()))
    expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
    if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        db.add(RevokedToken(jti=jti, expires_at=expires_at))
        db.commit()
    return {"status": "logged_out"}


@router.get("/me", response_model=UserPublic)
def me(auth: tuple[User, dict] = Depends(get_current_user)) -> UserPublic:
    user, _claims = auth
    return UserPublic(
        id=user.id,
        email=user.email,
        username=user.username,
        role=user.role or "user",
    )
