from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.auth import (
    create_access_token,
    get_current_user,
    get_user_permissions,
    hash_password,
    require_admin,
    verify_password,
)
from app.database import get_db
from app.models import RolePermission, User
from app.schemas import (
    LoginRequest,
    PasswordResetRequest,
    RolePermissionUpdate,
    UserCreate,
    UserUpdate,
)
from app.services.helpers import log_activity

router = APIRouter(tags=["Auth & Users"])


@router.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if user.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is deactivated")

    token = create_access_token({"sub": str(user.user_id), "role": user.role})
    perms = get_user_permissions(db, user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user.user_id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "role": user.role,
            "status": user.status,
            "permissions": perms,
        },
    }


@router.get("/api/auth/me")
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        "user_id": current_user.user_id,
        "name": current_user.name,
        "email": current_user.email,
        "phone": current_user.phone,
        "role": current_user.role,
        "status": current_user.status,
        "permissions": get_user_permissions(db, current_user.role),
    }


@router.get("/api/users")
def list_users(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.user_id.asc()).all()
    return [
        {
            "user_id": u.user_id,
            "name": u.name,
            "email": u.email,
            "phone": u.phone,
            "role": u.role,
            "status": u.status,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


@router.post("/api/users", status_code=201)
def create_user(payload: UserCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")
    u = User(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role,
        status=payload.status,
    )
    db.add(u)
    db.flush()
    log_activity(db, current_user.user_id, "User Created", f"Created user {u.name} ({u.role}).")
    db.commit()
    return {"user_id": u.user_id, "name": u.name, "email": u.email, "role": u.role, "status": u.status}


@router.put("/api/users/{user_id}")
def update_user(
    user_id: int,
    payload: UserUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.user_id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(u, field, val)
    log_activity(db, current_user.user_id, "User Updated", f"Updated user {u.name} (role={u.role}, status={u.status}).")
    db.commit()
    return {"user_id": u.user_id, "name": u.name, "email": u.email, "phone": u.phone, "role": u.role, "status": u.status}


@router.post("/api/users/{user_id}/reset-password")
def reset_password(
    user_id: int,
    payload: PasswordResetRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.user_id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    u.password_hash = hash_password(payload.new_password)
    log_activity(db, current_user.user_id, "Password Reset", f"Reset password for user {u.name}.")
    db.commit()
    return {"message": "Password reset successfully"}


@router.get("/api/permissions")
def list_permissions(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    perms = db.query(RolePermission).all()
    return [
        {
            "role": p.role,
            "can_view_salary": p.can_view_salary,
            "can_download_resume": p.can_download_resume,
            "can_modify_candidates": p.can_modify_candidates,
            "can_delete_candidates": p.can_delete_candidates,
            "can_export_data": p.can_export_data,
        }
        for p in perms
    ]


@router.put("/api/permissions/{role}")
def update_permissions(
    role: str,
    payload: RolePermissionUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    perm = db.query(RolePermission).filter(RolePermission.role == role).first()
    if not perm:
        perm = RolePermission(role=role)
        db.add(perm)
    perm.can_view_salary = payload.can_view_salary
    perm.can_download_resume = payload.can_download_resume
    perm.can_modify_candidates = payload.can_modify_candidates
    perm.can_delete_candidates = payload.can_delete_candidates
    perm.can_export_data = payload.can_export_data
    log_activity(db, current_user.user_id, "Permission Changed", f"Updated permissions for role '{role}'.")
    db.commit()
    return {"message": "Permissions updated", "role": role}
