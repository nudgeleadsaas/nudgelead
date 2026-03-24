"""
Admin Dashboard Routes for NudgeLead
Protected endpoints that only users with role="admin" can access.
"""
from fastapi import APIRouter, HTTPException, Depends, Request
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from pydantic import BaseModel

# These will be imported from the main server module
db = None
get_current_user = None


# ============ PYDANTIC MODELS ============

class AdminStatsResponse(BaseModel):
    total_users: int
    active_users_7_days: int
    total_leads: int


class AdminUserResponse(BaseModel):
    user_id: str
    email: str
    created_at: Optional[str] = None
    last_login: Optional[str] = None
    timezone: Optional[str] = None
    role: str


# ============ ADMIN DEPENDENCY ============

def get_admin_user_dependency():
    """
    Factory function that creates the admin user dependency.
    This is needed because get_current_user is set dynamically.
    """
    async def _get_admin_user(request):
        """
        Dependency that ensures the current user has admin role.
        
        - Calls get_current_user
        - Checks that current_user["role"] == "admin"
        - If not admin, raises HTTPException with status 403
        - Returns the current_user if valid
        """
        if get_current_user is None:
            raise HTTPException(status_code=500, detail="Admin router not initialized")
        
        # Get the current user using the imported dependency
        current_user = await get_current_user(request)
        
        # Treat missing role as "user" for backwards compatibility
        user_role = current_user.get("role", "user")
        
        if user_role != "admin":
            raise HTTPException(status_code=403, detail="Not authorized")
        
        return current_user
    
    return _get_admin_user


# Create the dependency
async def get_admin_user(request):
    """Admin user dependency - requires get_current_user to be initialized first"""
    import logging
    logger = logging.getLogger(__name__)
    
    if get_current_user is None:
        raise HTTPException(status_code=500, detail="Admin router not initialized")
    
    current_user = await get_current_user(request)
    user_role = current_user.get("role", "user")
    
    # Debug logging
    logger.info(f"ADMIN CHECK - Email: {current_user.get('email')}, Role: '{user_role}', User ID: {current_user.get('user_id')}")
    
    if user_role != "admin":
        logger.warning(f"ADMIN DENIED - User {current_user.get('email')} has role '{user_role}', not 'admin'")
        raise HTTPException(status_code=403, detail="Not authorized")
    
    return current_user


# ============ ROUTER SETUP ============

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


def init_admin_router(database, current_user_dep):
    """
    Initialize the admin router with database and auth dependencies.
    Must be called before the router can be used.
    """
    global db, get_current_user
    db = database
    get_current_user = current_user_dep


# ============ ADMIN ENDPOINTS ============

@router.get("/stats", response_model=AdminStatsResponse)
async def get_admin_stats(request: Request):
    """
    Get system-level metrics for the admin dashboard.
    
    Returns:
    - total_users: Total number of documents in users collection
    - active_users_7_days: Users where last_login >= now - 7 days
    - total_leads: Total number of documents in leads collection
    """
    # Verify admin access
    await get_admin_user(request)
    
    # Total users
    total_users = await db.users.count_documents({})
    
    # Active users in last 7 days
    seven_days_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    active_users_7_days = await db.users.count_documents({
        "last_login": {"$gte": seven_days_ago}
    })
    
    # Total leads
    total_leads = await db.leads.count_documents({})
    
    return AdminStatsResponse(
        total_users=total_users,
        active_users_7_days=active_users_7_days,
        total_leads=total_leads
    )


@router.get("/users", response_model=List[AdminUserResponse])
async def get_admin_users(request: Request):
    """
    Get a list of all users with selected fields.
    
    Returns only:
    - user_id
    - email
    - created_at
    - last_login
    - timezone
    - role
    
    Does NOT include password_hash or other sensitive fields.
    """
    # Verify admin access
    await get_admin_user(request)
    
    users = []
    
    # Use projection to exclude sensitive fields and only get what we need
    projection = {
        "_id": 0,
        "user_id": 1,
        "email": 1,
        "created_at": 1,
        "last_login": 1,
        "timezone": 1,
        "role": 1
    }
    
    # Helper to convert datetime to string if needed
    def to_str(value):
        if value is None:
            return None
        if isinstance(value, datetime):
            return value.isoformat()
        return str(value)
    
    # Iterate using Motor async cursor
    async for user_doc in db.users.find({}, projection):
        users.append(AdminUserResponse(
            user_id=user_doc.get("user_id", ""),
            email=user_doc.get("email", ""),
            created_at=to_str(user_doc.get("created_at")),
            last_login=to_str(user_doc.get("last_login")),
            timezone=user_doc.get("timezone", "America/Denver"),
            role=user_doc.get("role", "user")  # Default to "user" for backwards compatibility
        ))
    
    return users


# ============ FUTURE-READY PLACEHOLDER ENDPOINTS ============
# These are stubs for future implementation

@router.get("/metrics/stripe")
async def get_stripe_metrics(request: Request):
    """
    Future: Return Stripe subscription data.
    - Trial vs paid segmentation
    - MRR, churn rate, etc.
    """
    await get_admin_user(request)
    return {
        "message": "Stripe metrics endpoint - Coming soon",
        "trial_users": 0,
        "paid_users": 0,
        "mrr": 0
    }


@router.get("/metrics/fis")
async def get_fis_metrics(request: Request):
    """
    Future: Return Follow-Up Intelligence Score averages.
    """
    await get_admin_user(request)
    return {
        "message": "FIS metrics endpoint - Coming soon",
        "average_fis_score": 0,
        "elite_operators_count": 0
    }


@router.get("/metrics/ai")
async def get_ai_metrics(request: Request):
    """
    Future: Return AI failure tracking data.
    """
    await get_admin_user(request)
    return {
        "message": "AI metrics endpoint - Coming soon",
        "total_ai_requests": 0,
        "failed_requests": 0,
        "fallback_used": 0
    }


@router.get("/metrics/emails")
async def get_email_metrics(request: Request):
    """
    Future: Return morning brief delivery metrics.
    """
    await get_admin_user(request)
    return {
        "message": "Email metrics endpoint - Coming soon",
        "emails_sent_today": 0,
        "delivery_rate": 0
    }
