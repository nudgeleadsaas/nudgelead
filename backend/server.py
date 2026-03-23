from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
import json
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from enum import Enum
import uuid
from datetime import datetime, timezone, timedelta
import pytz
import bcrypt
import jwt
import httpx
import urllib.parse
import resend
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Resend configuration
resend.api_key = os.environ.get('RESEND_API_KEY')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'Followup@team.nudgelead.com')

# Scheduler for background jobs
scheduler = AsyncIOScheduler()

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'nudgelead-secret-key-2024')
JWT_ALGORITHM = "HS256"

# Google OAuth Config
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID')
GOOGLE_CLIENT_SECRET = os.environ.get('GOOGLE_CLIENT_SECRET')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============ MODELS ============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    timezone: Optional[str] = "America/Denver"

class UserLogin(BaseModel):
    email: EmailStr
    password: str
    timezone: Optional[str] = None  # Browser-detected timezone

class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    signature: Optional[str] = None
    gmail_connected: bool = False
    timezone: str = "America/Denver"
    role: str = "user"

class TimezoneUpdate(BaseModel):
    timezone: str

class FISBreakdown(BaseModel):
    on_time_percent: float
    overdue_count: int
    overdue_score: float
    completion_rate: float
    total_scheduled_30d: int = 0
    is_provisional: bool = False  # True if < 3 follow-ups in 30 days
    canceled_while_overdue_30d: int = 0  # Canceled while overdue in last 30 days

class FISCoachingSuggestion(BaseModel):
    type: str  # "overdue", "on_time", "completion", "provisional"
    message: str
    estimated_impact: float = 0  # Estimated score boost

class FISScoreChange(BaseModel):
    delta: int
    reason: str

class FISResponse(BaseModel):
    fis_score: int
    fis_previous_score: Optional[int] = None
    fis_last_calculated_at: Optional[str] = None
    tier: str
    trend: str  # "up", "down", "neutral"
    breakdown: FISBreakdown
    coaching: List[FISCoachingSuggestion] = []
    score_change: Optional[FISScoreChange] = None

class LeadBase(BaseModel):
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    status: str = "New"  # Pipeline status: New, Nurturing, Active, Closed
    contact_status: str = "new"  # Contact status: "new" or "contacted"
    follow_up_date: Optional[str] = None
    last_contacted: Optional[str] = None
    situation: Optional[str] = None  # Actively looking, Looking soon, Just browsing, Past client / referral, Unknown
    lead_source: Optional[str] = None  # Zillow, Realtor.com, Referral, Open house, Website, Other
    follow_up_count: int = 0  # Number of times lead has been contacted
    # Structured lead fields for smarter AI follow-ups
    lead_type: Optional[str] = None  # Buyer, Seller, Investor
    price_range: Optional[str] = None  # e.g. "$300k-$500k"
    timeline: Optional[str] = None  # ASAP, 1-3 months, 3-6 months, 6+ months, Just browsing
    motivation: Optional[str] = None  # Short text about what's driving them
    last_interaction: Optional[str] = None  # Short note about last interaction
    lead_temperature: Optional[str] = None  # Hot, Warm, Cold
    # Pre-generated draft fields
    next_email_draft: Optional[str] = None
    next_text_draft: Optional[str] = None
    next_phone_script: Optional[str] = None
    draft_generated_at: Optional[str] = None
    draft_reason: Optional[str] = None
    last_sent_message: Optional[str] = None

class LeadCreate(LeadBase):
    pass

class LeadUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None
    contact_status: Optional[str] = None
    follow_up_date: Optional[str] = None
    last_contacted: Optional[str] = None
    situation: Optional[str] = None
    lead_source: Optional[str] = None
    lead_type: Optional[str] = None
    price_range: Optional[str] = None
    timeline: Optional[str] = None
    motivation: Optional[str] = None
    last_interaction: Optional[str] = None
    lead_temperature: Optional[str] = None

class LeadResponse(LeadBase):
    lead_id: str
    user_id: str
    created_at: str
    is_demo: bool = False  # Flag for demo/onboarding leads
    days_since_last_contact: Optional[int] = None  # Auto-calculated

def _enrich_lead_response(lead_dict: dict) -> dict:
    """Add computed fields (days_since_last_contact) to a lead dict before building LeadResponse."""
    d = {k: v for k, v in lead_dict.items() if k != "_id"}
    lc = d.get("last_contacted")
    if lc:
        try:
            if "T" in lc:
                last_date = datetime.fromisoformat(lc.replace("Z", "+00:00"))
            else:
                last_date = datetime.strptime(lc, "%Y-%m-%d")
            if last_date.tzinfo is None:
                last_date = last_date.replace(tzinfo=timezone.utc)
            d["days_since_last_contact"] = (datetime.now(timezone.utc) - last_date).days
        except Exception:
            pass
    return d


class AIFollowUpRequest(BaseModel):
    lead_id: str
    tone: str = "email"  # email, sms, or phone

class AIFollowUpResponse(BaseModel):
    reason: str
    message: str
    tone: str

class SignatureUpdate(BaseModel):
    signature: str  # HTML signature

class UserProfileResponse(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    signature: Optional[str] = None
    gmail_connected: bool = False

class SendEmailRequest(BaseModel):
    lead_id: str
    to_email: str
    subject: str
    body: str  # HTML body
    bcc_self: bool = True

class EmailLogEntry(BaseModel):
    log_id: str
    user_id: str
    user_email: str
    email_type: str  # "daily_summary", "manual", etc.
    recipient_email: str
    subject: str
    leads_count: int = 0
    resend_id: Optional[str] = None
    status: str  # "sent", "failed"
    error_message: Optional[str] = None
    sent_at: str

class TemplateBase(BaseModel):
    name: str
    category: str  # intro, check-in, market-update, price-reduction, just-listed, custom
    subject: str
    body: str
    tone: str = "email"  # email or sms

class TemplateCreate(TemplateBase):
    pass

class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    subject: Optional[str] = None
    body: Optional[str] = None
    tone: Optional[str] = None

class TemplateResponse(TemplateBase):
    template_id: str
    user_id: str
    is_default: bool = False
    created_at: str

# ============ FOLLOW-UP TRACKING MODELS ============

class FollowUpStatus(str, Enum):
    PENDING = "pending"
    COMPLETED = "completed"
    CANCELED = "canceled"  # Soft-deleted follow-ups

class FollowUpCreate(BaseModel):
    lead_id: str
    scheduled_for: str  # ISO date string YYYY-MM-DD
    notes: Optional[str] = None

class FollowUpUpdate(BaseModel):
    scheduled_for: Optional[str] = None
    notes: Optional[str] = None

class SnoozeOption(str, Enum):
    ONE_HOUR = "1_hour"
    FOUR_HOURS = "4_hours"
    TOMORROW = "tomorrow"

class SnoozeRequest(BaseModel):
    duration: SnoozeOption

class FollowUpResponse(BaseModel):
    followup_id: str
    lead_id: str
    user_id: str
    scheduled_for: str
    completed_at: Optional[str] = None
    status: str  # "pending" or "completed"
    notes: Optional[str] = None
    created_at: str
    updated_at: str

# ============ AUTO-CONFIRM FOLLOW-UP MODELS ============

class AutoConfirmRequest(BaseModel):
    message_type: str  # "email", "sms", or "phone"
    message_preview: Optional[str] = None  # Short preview of the message sent

class AutoConfirmResponse(BaseModel):
    success: bool
    undo_token: str
    next_followup_date: str
    next_followup_formatted: str
    follow_up_reason: str
    intelligence_score: int
    score_change: int
    message: str

class UndoFollowUpRequest(BaseModel):
    undo_token: str

class ActivityLogEntry(BaseModel):
    activity_id: str
    lead_id: str
    user_id: str
    activity_type: str  # "followup_sent", "followup_undo", etc.
    message_type: Optional[str] = None  # "email", "sms", "phone"
    message_preview: Optional[str] = None
    metadata: Optional[dict] = None
    created_at: str

# ============ EMAIL FOLLOW-UP PAGE MODELS ============

class EmailFollowUpDraft(BaseModel):
    draft_id: str
    lead_id: str
    user_id: str
    ai_message_email: str  # Full email message
    ai_message_text: str   # SMS-style short message
    ai_message_phone: str  # Phone script
    ai_reason: str         # Why this follow-up is suggested
    suggested_next_date: str  # ISO date string
    fis_score: int = 0  # Follow-up Intelligence Score at time of generation
    message_type_default: str = "email"  # Default message type
    status: str = "pending"  # pending, completed, expired
    created_at: str
    completed_at: Optional[str] = None
    expires_at: str  # Drafts expire after 48 hours

class EmailFollowUpResponse(BaseModel):
    draft_id: str
    lead_id: str
    lead_name: str
    lead_email: Optional[str] = None
    lead_phone: Optional[str] = None
    lead_situation: Optional[str] = None
    lead_context: str
    ai_message: str
    ai_reason: str
    suggested_next_date: str
    fis_score: int
    message_type: str
    created_at: str

class MarkAsSentRequest(BaseModel):
    message_type: str  # "email" or "text"
    edited_message: Optional[str] = None

# ============ AUTH HELPERS ============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def _get_cookie_domain(request: Request):
    """Return the cookie domain based on the request host.
    Checks Host, X-Forwarded-Host, Origin, and Referer headers
    to handle reverse-proxy environments."""
    candidates = [
        request.headers.get("host", ""),
        request.headers.get("x-forwarded-host", ""),
        request.headers.get("origin", ""),
        request.headers.get("referer", ""),
    ]
    for header in candidates:
        if "nudgelead.com" in header:
            return ".nudgelead.com"
        if "emergentagent.com" in header:
            return ".preview.emergentagent.com"
    return None

def _set_auth_cookie(response: Response, request: Request, token: str):
    """Set the session_token cookie with consistent settings."""
    domain = _get_cookie_domain(request)
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        path="/",
        max_age=7*24*60*60,
        domain=domain,
    )

def _clear_auth_cookie(response: Response, request: Request):
    """Delete the session_token cookie matching how it was set."""
    domain = _get_cookie_domain(request)
    response.delete_cookie(key="session_token", path="/", domain=domain)
    # Also clear without domain in case of legacy cookies
    response.delete_cookie(key="session_token", path="/")


async def get_current_user(request: Request) -> dict:
    # Check cookie first
    session_token = request.cookies.get("session_token")
    
    # Then check Authorization header
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        logger.debug(f"AUTH FAIL: No session_token cookie or Bearer header on {request.url.path}")
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check if it's a Google OAuth session
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if session:
        expires_at = session["expires_at"]
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            logger.warning(f"AUTH FAIL: Session expired for user_id={session.get('user_id')} on {request.url.path}")
            raise HTTPException(status_code=401, detail="Session expired")
        
        user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        logger.info(f"AUTH: Session user {user.get('email')} with role '{user.get('role', 'NOT SET')}'")
        return user
    
    # Try JWT token
    try:
        payload = jwt.decode(session_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"user_id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        logger.info(f"AUTH: JWT user {user.get('email')} with role '{user.get('role', 'NOT SET')}'")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============ AUTH ROUTES ============

@api_router.post("/auth/register", response_model=UserResponse)
async def register(user: UserCreate, request: Request, response: Response):
    # Check if email exists
    existing = await db.users.find_one({"email": user.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate timezone if provided
    user_timezone = user.timezone or "America/Denver"
    try:
        pytz.timezone(user_timezone)
    except pytz.exceptions.UnknownTimeZoneError:
        user_timezone = "America/Denver"
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": user.email,
        "name": user.name,
        "password_hash": hash_password(user.password),
        "picture": None,
        "timezone": user_timezone,
        "role": "user",  # Default role for new users
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_login": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Create session token (JWT)
    token = create_jwt_token(user_id)
    _set_auth_cookie(response, request, token)
    
    return UserResponse(user_id=user_id, email=user.email, name=user.name, timezone=user_timezone, role="user")

@api_router.post("/auth/login", response_model=UserResponse)
async def login(user: UserLogin, request: Request, response: Response):
    user_doc = await db.users.find_one({"email": user.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check for password_hash (new) or password (legacy from Stripe signup bug)
    stored_password = user_doc.get("password_hash") or user_doc.get("password")
    if not stored_password:
        raise HTTPException(status_code=401, detail="Please use Google login for this account")
    
    if not verify_password(user.password, stored_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Migrate legacy "password" field to "password_hash" if needed
    if "password" in user_doc and "password_hash" not in user_doc:
        await db.users.update_one(
            {"user_id": user_doc["user_id"]},
            {"$set": {"password_hash": user_doc["password"]}, "$unset": {"password": ""}}
        )
    
    # Update timezone if provided and user doesn't have one set (or has default)
    if user.timezone:
        current_tz = user_doc.get("timezone")
        if not current_tz or current_tz == "America/Denver":
            # Validate IANA timezone
            try:
                pytz.timezone(user.timezone)
                await db.users.update_one(
                    {"user_id": user_doc["user_id"]},
                    {"$set": {"timezone": user.timezone}}
                )
                user_doc["timezone"] = user.timezone
            except pytz.exceptions.UnknownTimeZoneError:
                pass  # Invalid timezone, keep existing
    
    # Update last_login timestamp
    await db.users.update_one(
        {"user_id": user_doc["user_id"]},
        {"$set": {"last_login": datetime.now(timezone.utc).isoformat()}}
    )
    
    token = create_jwt_token(user_doc["user_id"])
    _set_auth_cookie(response, request, token)
    
    return UserResponse(
        user_id=user_doc["user_id"],
        email=user_doc["email"],
        name=user_doc["name"],
        picture=user_doc.get("picture"),
        timezone=user_doc.get("timezone", "America/Denver"),
        role=user_doc.get("role", "user")
    )

@api_router.post("/auth/session")
async def process_google_session(request: Request, response: Response):
    """Process OAuth session - handles both Emergent Auth and direct Google OAuth"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Check if this is a direct Google OAuth session (starts with "sess_")
    if session_id.startswith("sess_"):
        # This is from our direct Google OAuth flow
        session_doc = await db.user_sessions.find_one({"session_token": session_id})
        if not session_doc:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        # Check expiry
        expires_at = datetime.fromisoformat(session_doc["expires_at"].replace("Z", "+00:00"))
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(status_code=401, detail="Session expired")
        
        user_id = session_doc["user_id"]
        user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        if not user_doc:
            raise HTTPException(status_code=401, detail="User not found")
        
        session_token = session_id  # Use the same token
        email = user_doc["email"]
        name = user_doc.get("name", email.split("@")[0])
        picture = user_doc.get("picture")
    else:
        # Exchange session_id for user data from Emergent Auth
        async with httpx.AsyncClient() as client:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        auth_data = auth_response.json()
        email = auth_data["email"]
        name = auth_data["name"]
        picture = auth_data.get("picture")
        session_token = auth_data["session_token"]
        
        # Check if user exists, create if not
        user_doc = await db.users.find_one({"email": email}, {"_id": 0})
        if user_doc:
            user_id = user_doc["user_id"]
            # Update user info and last_login
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "name": name, 
                    "picture": picture,
                    "last_login": datetime.now(timezone.utc).isoformat()
                }}
            )
        else:
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            user_doc = {
                "user_id": user_id,
                "email": email,
                "name": name,
                "picture": picture,
                "role": "user",  # Default role for new users
                "timezone": "America/Denver",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "last_login": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(user_doc)
        
        # Store session for Emergent Auth flow
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    # Set auth cookie consistently
    _set_auth_cookie(response, request, session_token)
    
    # Re-fetch user to get the latest role (in case it was updated)
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    return {
        "user_id": user_id,
        "email": email,
        "name": name,
        "picture": picture,
        "role": user_doc.get("role", "user"),
        "timezone": user_doc.get("timezone", "America/Denver")
    }

@api_router.get("/auth/google")
async def google_login(request: Request):
    """Initiate Google OAuth flow"""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Google OAuth not configured")
    
    # Get the redirect URI from the request origin
    origin = request.headers.get("origin") or request.headers.get("referer", "").rstrip("/")
    if not origin:
        origin = os.environ.get("FRONTEND_URL", "https://nudgelead.com")
    
    # Clean up origin to get base URL
    if "/api" in origin:
        origin = origin.split("/api")[0]
    
    redirect_uri = f"{origin}/api/auth/google/callback"
    
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent"
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    return {"auth_url": auth_url}

@api_router.get("/auth/google/callback")
async def google_callback(request: Request, response: Response, code: str = None, error: str = None):
    """Handle Google OAuth callback"""
    logger.info(f"Google callback received - code: {bool(code)}, error: {error}")
    
    if error:
        logger.error(f"Google OAuth error: {error}")
        return Response(
            status_code=302,
            headers={"Location": f"/?error={error}"}
        )
    
    if not code:
        logger.error("No code received from Google")
        return Response(
            status_code=302,
            headers={"Location": "/?error=no_code"}
        )
    
    # Build redirect URI dynamically from the actual request
    # Use X-Forwarded-Host (set by ingress/proxy) > Host header > request URL
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or str(request.url).split("/api/")[0].replace("https://", "").replace("http://", "")
    scheme = request.headers.get("x-forwarded-proto", "https")
    redirect_uri = f"{scheme}://{host}/api/auth/google/callback"
    logger.info(f"Google callback - derived redirect_uri: {redirect_uri} (host={host}, scheme={scheme})")
    
    logger.info(f"Using redirect_uri: {redirect_uri}")
    
    try:
        # Exchange code for tokens
        async with httpx.AsyncClient() as client:
            token_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri
                }
            )
        
        if token_response.status_code != 200:
            error_detail = token_response.text
            logger.error(f"Token exchange failed: {token_response.status_code} - {error_detail}")
            # Parse Google's error response
            try:
                error_json = token_response.json()
                error_code = error_json.get("error", "unknown")
                error_desc = error_json.get("error_description", "")
            except:
                error_code = "token_exchange_failed"
                error_desc = ""
            return Response(
                status_code=302,
                headers={"Location": f"/?error={error_code}&desc={urllib.parse.quote(error_desc)}&redirect_used={urllib.parse.quote(redirect_uri)}"}
            )
        
        tokens = token_response.json()
        access_token = tokens.get("access_token")
        
        # Get user info from Google
        async with httpx.AsyncClient() as client:
            userinfo_response = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"}
            )
        
        if userinfo_response.status_code != 200:
            logger.error(f"Userinfo request failed: {userinfo_response.text}")
            return Response(
                status_code=302,
                headers={"Location": "/?error=userinfo_failed"}
            )
        
        userinfo = userinfo_response.json()
        email = userinfo.get("email")
        name = userinfo.get("name", email.split("@")[0])
        picture = userinfo.get("picture")
        
        # Check if user exists, create if not
        user_doc = await db.users.find_one({"email": email}, {"_id": 0})
        if user_doc:
            user_id = user_doc["user_id"]
            # Update user info
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "name": name, 
                    "picture": picture, 
                    "auth_provider": "google",
                    "last_login": datetime.now(timezone.utc).isoformat()
                }}
            )
        else:
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            user_doc = {
                "user_id": user_id,
                "email": email,
                "name": name,
                "picture": picture,
                "auth_provider": "google",
                "role": "user",  # Default role for new users
                "timezone": "America/Denver",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "last_login": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(user_doc)
        
        # Create session token
        session_token = f"sess_{uuid.uuid4().hex}"
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        
        # Determine the base URL for redirect based on the host header
        # This is more reliable than origin/referer which come from Google
        host = request.headers.get("host", "")
        logger.info(f"Google OAuth redirect - host header: {host}")
        
        if "nudgelead.com" in host:
            base_url = "https://nudgelead.com"
        elif "emergentagent.com" in host:
            # Extract the full preview URL
            base_url = f"https://{host}"
        else:
            # Fallback to production
            base_url = "https://nudgelead.com"
        
        # Create response with redirect to base URL with session_id in hash
        # This allows the frontend AuthCallback to handle it properly
        redirect_url = f"{base_url}/#session_id={session_token}"
        logger.info(f"Google OAuth redirecting to: {redirect_url}")
        
        redirect_response = Response(
            status_code=302,
            headers={"Location": redirect_url}
        )
        
        # Set auth cookie on the redirect response
        domain = _get_cookie_domain(request)
        redirect_response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=True,
            secure=True,
            samesite="lax",
            path="/",
            max_age=7*24*60*60,
            domain=domain,
        )
        
        logger.info(f"Google OAuth successful for user {email}, redirecting to {redirect_url}")
        return redirect_response
        
    except Exception as e:
        logger.error(f"Google OAuth error: {e}")
        return Response(
            status_code=302,
            headers={"Location": f"/?error=oauth_error"}
        )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        picture=user.get("picture"),
        timezone=user.get("timezone", "America/Denver"),
        role=user.get("role", "user")
    )

@api_router.put("/auth/timezone")
async def update_timezone(tz_update: TimezoneUpdate, user: dict = Depends(get_current_user)):
    """Update user's timezone"""
    try:
        pytz.timezone(tz_update.timezone)
    except pytz.exceptions.UnknownTimeZoneError:
        raise HTTPException(status_code=400, detail="Invalid timezone")
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"timezone": tz_update.timezone}}
    )
    
    return {"message": "Timezone updated", "timezone": tz_update.timezone}

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    _clear_auth_cookie(response, request)
    return {"message": "Logged out"}

# ============ HELPER FUNCTIONS ============

HIGH_INTENT_KEYWORDS = {"open house", "showing", "requested info", "toured", "pre-approved", "preapproved", "offer", "walkthrough", "visited", "viewed", "saw the home", "loved the"}

def _detect_high_intent(last_interaction: str) -> bool:
    """Check if last interaction indicates high-intent activity."""
    if not last_interaction:
        return False
    text = last_interaction.lower()
    return any(kw in text for kw in HIGH_INTENT_KEYWORDS)


def calculate_suggested_followup_date(
    situation: str = None,
    is_after_contact: bool = False,
    lead_temperature: str = None,
    days_since_last_contact: int = None,
    last_interaction: str = None,
    timeline: str = None,
) -> dict:
    """Calculate follow-up date, urgency, and reason based on temperature-first logic.

    Returns dict with keys: date (str), days (int), urgency (str), reason (str).
    """
    today = datetime.now(timezone.utc)
    dslc = days_since_last_contact  # shorthand
    temp = (lead_temperature or "").strip().lower()
    high_intent = _detect_high_intent(last_interaction)
    fast_timeline = (timeline or "").lower() in ("asap", "1-3 months")

    # ── Temperature-first rules ──
    if temp == "hot":
        if dslc is not None and dslc == 0:
            days, urgency = 1, "Soon"
            reason = "Hot lead contacted today — follow up tomorrow to keep momentum."
        elif dslc is not None and dslc <= 2:
            days, urgency = 0, "Immediate"
            reason = "Hot lead last contacted 1-2 days ago — reach out today before they go cold."
        elif dslc is not None and dslc >= 3:
            days, urgency = 0, "Immediate"
            reason = f"Hot lead hasn't heard from you in {dslc} days — follow up now before they move on."
        else:
            days, urgency = 1, "Soon"
            reason = "Hot lead — quick follow-up keeps you top of mind."

    elif temp == "warm":
        if dslc is not None and dslc <= 2:
            days, urgency = 2, "Standard"
            reason = "Warm lead recently contacted — give them a couple of days, then check in."
        elif dslc is not None and 3 <= dslc <= 5:
            days, urgency = 1, "Soon"
            reason = f"Warm lead — it's been {dslc} days. A quick touchpoint now keeps you relevant."
        elif dslc is not None and dslc >= 6:
            days, urgency = 0, "Immediate"
            reason = f"Warm lead going quiet for {dslc} days — re-engage today before interest fades."
        else:
            days, urgency = 3, "Standard"
            reason = "Warm lead — follow up within a few days to stay on their radar."

    elif temp == "cold":
        if dslc is not None and dslc >= 14:
            days, urgency = 0, "Immediate"
            reason = f"Cold lead hasn't heard from you in {dslc} days — time for a re-engagement touch."
        else:
            days, urgency = 7, "Standard"
            reason = "Cold lead — a periodic check-in every 1-2 weeks keeps the door open."

    else:
        # No temperature set — fall back to situation-based logic
        if is_after_contact:
            sit = (situation or "").lower()
            if "actively" in sit:
                days, urgency = 2, "Soon"
                reason = "Active buyer — follow up in a couple of days to stay top of mind."
            elif "looking soon" in sit:
                days, urgency = 5, "Standard"
                reason = "Planning to move soon — keep in touch without being pushy."
            elif "browsing" in sit:
                days, urgency = 10, "Standard"
                reason = "Casual browser — gentle check-in in about a week."
            elif "past client" in sit or "referral" in sit:
                days, urgency = 14, "Standard"
                reason = "Past relationship — a periodic warm touchpoint works best."
            else:
                days, urgency = 5, "Standard"
                reason = "Standard follow-up timing to keep the conversation going."
        else:
            days, urgency = 3, "Standard"
            reason = "New lead — reach out within a few days to make a strong first impression."

    # ── Modifiers ──
    if high_intent and days > 0:
        reduction = min(2, days)
        days -= reduction
        reason += f" Recent high-intent activity ('{last_interaction[:40]}') — moved up by {reduction} day{'s' if reduction > 1 else ''}."
        if days == 0:
            urgency = "Immediate"
        elif days <= 2:
            urgency = "Soon"

    if fast_timeline and days > 1:
        days = max(0, days - 1)
        reason += f" Timeline is '{timeline}' — tightened by 1 day."
        if days == 0:
            urgency = "Immediate"
        elif days <= 2:
            urgency = "Soon"

    recommended_date = (today + timedelta(days=days)).strftime("%Y-%m-%d")
    return {"date": recommended_date, "days": days, "urgency": urgency, "reason": reason}

# ============ FIS (FOLLOW-UP INTELLIGENCE SCORE) ============

def get_fis_tier(score: int) -> str:
    """Get FIS tier label based on score"""
    if score >= 90:
        return "Elite Operator"
    elif score >= 80:
        return "Sharp Closer"
    elif score >= 70:
        return "Reliable Pro"
    elif score >= 60:
        return "Developing"
    else:
        return "Needs Attention"

def get_overdue_score(overdue_count: int) -> float:
    """Convert overdue count to 0-100 score"""
    if overdue_count == 0:
        return 100.0
    elif overdue_count <= 2:
        return 85.0
    elif overdue_count <= 5:
        return 70.0
    else:
        return 50.0

def calculate_deadline_utc(scheduled_date_str: str, user_tz) -> datetime:
    """
    Calculate the deadline for a follow-up in UTC.
    Fully timezone-aware with proper DST handling.
    
    Args:
        scheduled_date_str: Date string in YYYY-MM-DD format
        user_tz: pytz timezone object for user's timezone
    
    Returns:
        datetime: Deadline in UTC (end of scheduled day + 12h grace, in user's local time, converted to UTC)
    """
    # Parse the date
    scheduled_date = datetime.strptime(scheduled_date_str, "%Y-%m-%d")
    
    # Create end of day in user's local timezone (23:59:59.999999)
    # Using localize() properly handles DST transitions
    local_end_of_day = user_tz.localize(
        datetime(scheduled_date.year, scheduled_date.month, scheduled_date.day, 23, 59, 59, 999999),
        is_dst=None  # Let pytz figure out DST based on the date
    )
    
    # Add 12-hour grace period using normalize() to handle DST boundaries
    # This ensures if the grace period crosses a DST boundary, it's handled correctly
    deadline_local = user_tz.normalize(local_end_of_day + timedelta(hours=12))
    
    # Convert to UTC
    deadline_utc = deadline_local.astimezone(pytz.UTC)
    
    return deadline_utc

def generate_coaching_suggestions(on_time_percent: float, overdue_count: int, completion_rate: float, total_scheduled: int, canceled_overdue: int = 0) -> list:
    """
    Generate 1-2 actionable coaching suggestions based on FIS breakdown.
    Prioritizes by estimated score impact.
    """
    suggestions = []
    
    # Calculate estimated impacts
    # Overdue impact: difference between current overdue score and 100
    current_overdue_score = get_overdue_score(overdue_count)
    overdue_impact = (100 - current_overdue_score) * 0.30 if overdue_count > 0 else 0
    
    # On-time impact: estimate from +5% improvement (0.50 weight)
    on_time_gap = 85 - on_time_percent if on_time_percent < 85 else 0
    on_time_impact = min(5, on_time_gap) * 0.50 if on_time_gap > 0 else 0
    
    # Completion rate impact: estimate from +10% improvement (0.20 weight)
    completion_gap = 75 - completion_rate if completion_rate < 75 else 0
    completion_impact = min(10, completion_gap) * 0.20 if completion_gap > 0 else 0
    
    # Provisional impact (rough estimate)
    provisional_impact = 5 if total_scheduled < 3 else 0
    
    # Build suggestion candidates with estimated impacts
    candidates = []
    
    if overdue_count > 0:
        candidates.append({
            "type": "overdue",
            "message": f"You have {overdue_count} lead{'s' if overdue_count > 1 else ''} at risk of going cold. Following up quickly could save these deals and boost your score by up to {round(overdue_impact)} points.",
            "estimated_impact": overdue_impact
        })
    
    if on_time_percent < 85:
        candidates.append({
            "type": "on_time",
            "message": "Complete follow-ups before their deadline to improve on-time execution.",
            "estimated_impact": on_time_impact
        })
    
    if completion_rate < 75:
        candidates.append({
            "type": "completion",
            "message": "Finish scheduled follow-ups to strengthen your completion rate.",
            "estimated_impact": completion_impact
        })
    
    if total_scheduled < 3:
        candidates.append({
            "type": "provisional",
            "message": f"Schedule {3 - total_scheduled} more follow-up{'s' if (3 - total_scheduled) > 1 else ''} this month for a fully qualified score.",
            "estimated_impact": provisional_impact
        })
    
    # Sort by estimated impact (highest first)
    candidates.sort(key=lambda x: x["estimated_impact"], reverse=True)
    
    return candidates[:2]  # Limit to max 2 suggestions

def generate_score_change_reason(delta: int, breakdown: dict, prev_breakdown: dict = None) -> str:
    """Generate explanation for score change"""
    if delta == 0:
        return "Score unchanged."
    
    if delta > 0:
        # Score increased - find the reason
        if prev_breakdown:
            if breakdown.get("overdue_count", 0) < prev_breakdown.get("overdue_count", 0):
                cleared = prev_breakdown.get("overdue_count", 0) - breakdown.get("overdue_count", 0)
                return f"Cleared {cleared} overdue follow-up{'s' if cleared > 1 else ''}."
            if breakdown.get("on_time_percent", 0) > prev_breakdown.get("on_time_percent", 0):
                return "Improved on-time completion rate."
            if breakdown.get("completion_rate", 0) > prev_breakdown.get("completion_rate", 0):
                return "Improved completion rate."
        return "Overall execution improved."
    else:
        # Score decreased - find the reason
        if prev_breakdown:
            if breakdown.get("overdue_count", 0) > prev_breakdown.get("overdue_count", 0):
                new_overdue = breakdown.get("overdue_count", 0) - prev_breakdown.get("overdue_count", 0)
                return f"New overdue follow-up{'s' if new_overdue > 1 else ''} detected."
            if breakdown.get("on_time_percent", 0) < prev_breakdown.get("on_time_percent", 0):
                return "Late completion impacted on-time rate."
            if breakdown.get("completion_rate", 0) < prev_breakdown.get("completion_rate", 0):
                return "Completion rate decreased."
        return "Execution metrics declined."

async def calculate_fis_for_user(user_id: str) -> dict:
    """
    Calculate Follow-Up Intelligence Score for a user.
    Fully timezone-aware with proper DST handling.
    Includes soft-deleted (canceled) follow-ups in calculations.
    Returns score (0-100), breakdown, tier, and coaching suggestions.
    """
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    thirty_days_ago = (now - timedelta(days=30)).strftime("%Y-%m-%d")
    
    # Get user's timezone
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "timezone": 1})
    user_tz_str = user.get("timezone", "America/Denver") if user else "America/Denver"
    try:
        user_tz = pytz.timezone(user_tz_str)
    except pytz.exceptions.UnknownTimeZoneError:
        user_tz = pytz.timezone("America/Denver")
    
    # ========== Metric 1: On-Time Execution (50%) ==========
    # Only count completed follow-ups (NOT canceled)
    completed_in_window = await db.follow_ups.find({
        "user_id": user_id,
        "status": FollowUpStatus.COMPLETED.value,
        "completed_at": {"$gte": thirty_days_ago}
    }, {"_id": 0}).to_list(1000)
    
    on_time_count = 0
    total_completed = len(completed_in_window)
    
    for fu in completed_in_window:
        scheduled = fu.get("scheduled_for", "")
        completed = fu.get("completed_at", "")
        
        if scheduled and completed:
            try:
                deadline_utc = calculate_deadline_utc(scheduled, user_tz)
                if "T" in completed:
                    completed_dt = datetime.fromisoformat(completed.replace("Z", "+00:00"))
                    if completed_dt.tzinfo is None:
                        completed_dt = pytz.UTC.localize(completed_dt)
                else:
                    completed_dt = pytz.UTC.localize(datetime.strptime(completed, "%Y-%m-%d"))
                
                if completed_dt <= deadline_utc:
                    on_time_count += 1
            except (ValueError, TypeError, pytz.exceptions.AmbiguousTimeError, pytz.exceptions.NonExistentTimeError):
                completed_date = completed[:10] if "T" in completed else completed
                if completed_date <= scheduled:
                    on_time_count += 1
    
    on_time_percent = (on_time_count / total_completed * 100) if total_completed > 0 else 100.0
    
    # ========== Metric 2: Overdue Load (30%) ==========
    # Only count currently pending overdue (not canceled)
    overdue_count = await db.follow_ups.count_documents({
        "user_id": user_id,
        "status": FollowUpStatus.PENDING.value,
        "scheduled_for": {"$lt": today}
    })
    
    overdue_score = get_overdue_score(overdue_count)
    
    # ========== Metric 3: Completion Rate (20%) ==========
    # Include canceled follow-ups in denominator (they count as incomplete)
    # This prevents gaming by deleting overdue follow-ups
    
    # Total scheduled in window (includes pending, completed, AND canceled)
    scheduled_in_window = await db.follow_ups.count_documents({
        "user_id": user_id,
        "scheduled_for": {"$gte": thirty_days_ago, "$lte": today}
    })
    
    # Only completed count as "done"
    completed_in_scheduled_window = await db.follow_ups.count_documents({
        "user_id": user_id,
        "status": FollowUpStatus.COMPLETED.value,
        "scheduled_for": {"$gte": thirty_days_ago, "$lte": today}
    })
    
    completion_rate = (completed_in_scheduled_window / scheduled_in_window * 100) if scheduled_in_window > 0 else 100.0
    
    # Count canceled-while-overdue in last 30 days (for breakdown info)
    canceled_while_overdue = await db.follow_ups.count_documents({
        "user_id": user_id,
        "status": FollowUpStatus.CANCELED.value,
        "scheduled_for": {"$gte": thirty_days_ago, "$lt": today},
        "canceled_while_overdue": True
    })
    
    # Check if provisional (< 3 follow-ups in 30 days)
    is_provisional = scheduled_in_window < 3
    
    # ========== Calculate Raw Score ==========
    raw_score = (
        (on_time_percent * 0.50) +
        (overdue_score * 0.30) +
        (completion_rate * 0.20)
    )
    raw_score = max(0, min(100, round(raw_score)))
    
    # ========== Generate Coaching Suggestions ==========
    coaching = generate_coaching_suggestions(
        on_time_percent, 
        overdue_count, 
        completion_rate, 
        scheduled_in_window,
        canceled_while_overdue
    )
    
    return {
        "fis_score": raw_score,
        "tier": get_fis_tier(raw_score),
        "breakdown": {
            "on_time_percent": round(on_time_percent, 1),
            "overdue_count": overdue_count,
            "overdue_score": overdue_score,
            "completion_rate": round(completion_rate, 1),
            "total_scheduled_30d": scheduled_in_window,
            "is_provisional": is_provisional,
            "canceled_while_overdue_30d": canceled_while_overdue
        },
        "coaching": coaching,
        "calculated_at": now.isoformat()
    }

async def update_user_fis(user_id: str, force: bool = False) -> dict:
    """
    Calculate and store FIS for a user.
    Uses lazy evaluation - only recalculates if needed.
    Applies score smoothing for non-provisional users with 5+ follow-ups.
    
    Args:
        user_id: The user's ID
        force: If True, always recalculate regardless of cache
    
    Returns:
        Full FIS data including trend, coaching, and score_change
    """
    now = datetime.now(timezone.utc)
    
    # Get current user FIS data including breakdown for comparison
    user = await db.users.find_one(
        {"user_id": user_id}, 
        {"_id": 0, "fis_score": 1, "fis_previous_score": 1, "fis_last_calculated_at": 1, 
         "fis_last_followup_change": 1, "fis_last_breakdown": 1}
    )
    
    current_score = user.get("fis_score") if user else None
    last_calculated = user.get("fis_last_calculated_at") if user else None
    last_followup_change = user.get("fis_last_followup_change") if user else None
    prev_breakdown = user.get("fis_last_breakdown") if user else None
    
    # Determine if recalculation is needed
    needs_recalc = force
    
    if not needs_recalc:
        if last_calculated is None:
            needs_recalc = True
        else:
            try:
                last_calc_dt = datetime.fromisoformat(last_calculated.replace("Z", "+00:00"))
                if (now - last_calc_dt) > timedelta(hours=24):
                    needs_recalc = True
            except (ValueError, TypeError):
                needs_recalc = True
        
        if not needs_recalc and last_followup_change and last_calculated:
            try:
                change_dt = datetime.fromisoformat(last_followup_change.replace("Z", "+00:00"))
                calc_dt = datetime.fromisoformat(last_calculated.replace("Z", "+00:00"))
                if change_dt > calc_dt:
                    needs_recalc = True
            except (ValueError, TypeError):
                needs_recalc = True
    
    if needs_recalc:
        # Calculate new FIS
        fis_data = await calculate_fis_for_user(user_id)
        raw_score = fis_data["fis_score"]
        breakdown = fis_data["breakdown"]
        is_provisional = breakdown.get("is_provisional", True)
        total_scheduled = breakdown.get("total_scheduled_30d", 0)
        
        # Apply smoothing only if:
        # - Not provisional
        # - Has 5+ scheduled follow-ups in 30 days
        # - Has a previous score
        if current_score is not None and not is_provisional and total_scheduled >= 5:
            smoothed_score = round((current_score * 0.7) + (raw_score * 0.3))
            final_score = max(0, min(100, smoothed_score))
        else:
            final_score = raw_score
        
        # Determine trend
        if current_score is None:
            trend = "neutral"
        elif final_score > current_score:
            trend = "up"
        elif final_score < current_score:
            trend = "down"
        else:
            trend = "neutral"
        
        # Generate score change reason
        delta = final_score - current_score if current_score is not None else 0
        reason = generate_score_change_reason(delta, breakdown, prev_breakdown)
        score_change = {"delta": delta, "reason": reason} if current_score is not None else None
        
        # Store in users collection (including breakdown for future comparisons)
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "fis_score": final_score,
                "fis_previous_score": current_score,
                "fis_last_calculated_at": fis_data["calculated_at"],
                "fis_last_breakdown": breakdown
            }}
        )
        
        return {
            "fis_score": final_score,
            "fis_previous_score": current_score,
            "fis_last_calculated_at": fis_data["calculated_at"],
            "tier": get_fis_tier(final_score),
            "trend": trend,
            "breakdown": breakdown,
            "coaching": fis_data["coaching"],
            "score_change": score_change
        }
    else:
        # Return cached data - still need to fetch breakdown and coaching
        fis_data = await calculate_fis_for_user(user_id)
        
        prev_score = user.get("fis_previous_score")
        if prev_score is None:
            trend = "neutral"
        elif current_score > prev_score:
            trend = "up"
        elif current_score < prev_score:
            trend = "down"
        else:
            trend = "neutral"
        
        # Calculate delta for display
        delta = current_score - prev_score if prev_score is not None else 0
        reason = generate_score_change_reason(delta, fis_data["breakdown"], prev_breakdown)
        score_change = {"delta": delta, "reason": reason} if prev_score is not None else None
        
        return {
            "fis_score": current_score,
            "fis_previous_score": prev_score,
            "fis_last_calculated_at": last_calculated,
            "tier": get_fis_tier(current_score),
            "trend": trend,
            "breakdown": fis_data["breakdown"],
            "coaching": fis_data["coaching"],
            "score_change": score_change
        }

async def mark_fis_followup_change(user_id: str):
    """Mark that a follow-up change occurred for lazy FIS evaluation"""
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"fis_last_followup_change": datetime.now(timezone.utc).isoformat()}}
    )

# ============ ONBOARDING ROUTES ============

@api_router.get("/onboarding/status")
async def get_onboarding_status(user: dict = Depends(get_current_user)):
    """Get user's onboarding status"""
    # Check if user has any real leads
    real_lead_count = await db.leads.count_documents({
        "user_id": user["user_id"],
        "is_demo": {"$ne": True}
    })
    
    # Check if user has demo leads
    demo_lead_count = await db.leads.count_documents({
        "user_id": user["user_id"],
        "is_demo": True
    })
    
    # Check if onboarding session was started
    onboarding_started = user.get("onboarding_started", False)
    onboarding_completed = user.get("onboarding_completed", False)
    demo_session_completed = user.get("demo_session_completed", False)
    
    return {
        "needs_onboarding": real_lead_count == 0 and not onboarding_completed,
        "has_demo_leads": demo_lead_count > 0,
        "demo_lead_count": demo_lead_count,
        "real_lead_count": real_lead_count,
        "onboarding_started": onboarding_started,
        "onboarding_completed": onboarding_completed,
        "demo_session_completed": demo_session_completed,
        "show_reminder_banner": onboarding_started and not demo_session_completed and not onboarding_completed,
        "sms_opt_in": user.get("sms_opt_in", False),
    }

class SmsOptInRequest(BaseModel):
    phone_number: str
    sms_opt_in: bool

@api_router.post("/auth/sms-opt-in")
async def sms_opt_in(body: SmsOptInRequest, user: dict = Depends(get_current_user)):
    """Save SMS opt-in preference and phone number."""
    import re
    digits = re.sub(r"\D", "", body.phone_number)
    if len(digits) < 10:
        raise HTTPException(status_code=400, detail="Invalid phone number")
    if not body.sms_opt_in:
        raise HTTPException(status_code=400, detail="Consent is required")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "phone_number": body.phone_number,
            "sms_opt_in": True,
            "sms_opt_in_timestamp": datetime.now(timezone.utc).isoformat(),
        }},
    )
    return {"message": "SMS opt-in saved"}


class SendSmsRequest(BaseModel):
    lead_id: str
    message: str


@api_router.post("/sms/send")
async def send_sms_to_lead(body: SendSmsRequest, user: dict = Depends(get_current_user)):
    """Send an SMS message to a lead's phone number via Twilio."""
    lead = await db.leads.find_one(
        {"lead_id": body.lead_id, "user_id": user["user_id"]},
        {"_id": 0, "phone": 1, "first_name": 1, "last_name": 1},
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if not lead.get("phone"):
        raise HTTPException(status_code=400, detail="Lead has no phone number")
    if not body.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    # Normalize phone
    import re
    digits = re.sub(r"\D", "", lead["phone"])
    if len(digits) < 10:
        raise HTTPException(status_code=400, detail="Lead's phone number is invalid")
    if not digits.startswith("1"):
        digits = "1" + digits
    to_number = f"+{digits}"

    success = await send_twilio_sms(to_number, body.message.strip())
    if not success:
        raise HTTPException(status_code=500, detail="Failed to send SMS. Check Twilio configuration.")

    # Log it and update lead
    await db.leads.update_one(
        {"lead_id": body.lead_id},
        {"$set": {
            "last_contacted": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "last_sent_message": body.message.strip()[:500],
            "contact_status": "contacted",
        }, "$inc": {"follow_up_count": 1}},
    )

    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    return {"message": f"SMS sent to {lead_name}", "sent_to": to_number}


@api_router.post("/sms/test")
async def send_test_sms(user: dict = Depends(get_current_user)):
    """Send a test SMS to the user's own phone number to verify Twilio integration."""
    u = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0, "phone_number": 1, "name": 1})
    if not u or not u.get("phone_number"):
        raise HTTPException(status_code=400, detail="No phone number on your profile. Add one in Settings first.")

    import re
    digits = re.sub(r"\D", "", u["phone_number"])
    if len(digits) < 10:
        raise HTTPException(status_code=400, detail="Invalid phone number on profile")
    if not digits.startswith("1"):
        digits = "1" + digits
    to_number = f"+{digits}"

    first_name = (u.get("name") or "").split()[0] or "there"
    body = f"Hey {first_name}, this is a test from NudgeLead. SMS notifications are working!"
    success = await send_twilio_sms(to_number, body)
    if not success:
        raise HTTPException(status_code=500, detail="SMS failed. Check Twilio configuration or verify the number.")
    return {"message": f"Test SMS sent to {to_number}"}


@api_router.post("/onboarding/create-demo-leads")
async def create_demo_leads(user: dict = Depends(get_current_user)):
    """Create demo leads for new user onboarding"""
    
    # Check if user already has leads
    existing_leads = await db.leads.count_documents({"user_id": user["user_id"]})
    if existing_leads > 0:
        return {"message": "User already has leads", "created": False}
    
    now = datetime.now(timezone.utc)
    
    # Demo lead data
    demo_leads_data = [
        {
            "first_name": "Sarah",
            "last_name": "Johnson",
            "email": "sarah.johnson@example.com",
            "phone": "(555) 123-4567",
            "notes": "Looking to buy a home within 60 days",
            "status": "Active",
            "contact_status": "contacted",
            "situation": "Actively looking",
            "lead_source": "Zillow",
            "lead_type": "Buyer",
            "price_range": "$400k-$550k",
            "timeline": "1-3 months",
            "motivation": "Growing family, needs more space",
            "last_interaction": "Toured 3 homes last weekend, liked the one on Elm St",
            "lead_temperature": "Hot",
            "last_contacted": (now - timedelta(days=6)).strftime("%Y-%m-%d"),
            "follow_up_date": (now - timedelta(days=2)).strftime("%Y-%m-%d"),  # At risk
            "follow_up_count": 2,
            "is_demo": True
        },
        {
            "first_name": "Mike",
            "last_name": "Reynolds",
            "email": "mike.reynolds@example.com",
            "phone": "(555) 234-5678",
            "notes": "Interested in homes in the $450k range",
            "status": "Nurturing",
            "contact_status": "contacted",
            "situation": "Looking soon",
            "lead_source": "Open house",
            "lead_type": "Buyer",
            "price_range": "$400k-$500k",
            "timeline": "3-6 months",
            "motivation": "Relocating for work",
            "last_interaction": "Met at open house, exchanged contact info",
            "lead_temperature": "Warm",
            "last_contacted": (now - timedelta(days=4)).strftime("%Y-%m-%d"),
            "follow_up_date": now.strftime("%Y-%m-%d"),  # Due today
            "follow_up_count": 1,
            "is_demo": True
        },
        {
            "first_name": "Lisa",
            "last_name": "Martinez",
            "email": "lisa.martinez@example.com",
            "phone": "(555) 345-6789",
            "notes": "Considering selling in the spring",
            "status": "New",
            "contact_status": "contacted",
            "situation": "Just browsing",
            "lead_source": "Referral",
            "lead_type": "Seller",
            "price_range": "$600k-$750k",
            "timeline": "3-6 months",
            "motivation": "Downsizing after kids moved out",
            "last_interaction": "Phone call, asked about market conditions",
            "lead_temperature": "Warm",
            "last_contacted": (now - timedelta(days=12)).strftime("%Y-%m-%d"),
            "follow_up_date": (now - timedelta(days=5)).strftime("%Y-%m-%d"),  # At risk
            "follow_up_count": 1,
            "is_demo": True
        }
    ]
    
    created_leads = []
    for lead_data in demo_leads_data:
        lead_id = f"demo_{uuid.uuid4().hex[:12]}"
        lead_doc = {
            "lead_id": lead_id,
            "user_id": user["user_id"],
            **lead_data,
            "created_at": now.isoformat()
        }
        await db.leads.insert_one(lead_doc)
        created_leads.append(lead_doc)
    
    # Mark onboarding as started
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "onboarding_started": True,
            "onboarding_started_at": now.isoformat()
        }}
    )
    
    logger.info(f"Created {len(created_leads)} demo leads for user {user['user_id']}")
    
    return {
        "message": "Demo leads created successfully",
        "created": True,
        "leads": [{k: v for k, v in lead.items() if k != "_id"} for lead in created_leads]
    }

@api_router.post("/onboarding/complete-demo-session")
async def complete_demo_session(user: dict = Depends(get_current_user)):
    """Mark demo momentum session as completed"""
    now = datetime.now(timezone.utc)
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "demo_session_completed": True,
            "demo_session_completed_at": now.isoformat()
        }}
    )
    
    return {
        "success": True,
        "message": "Demo session completed! Now add your real leads."
    }

@api_router.post("/onboarding/skip")
async def skip_onboarding(user: dict = Depends(get_current_user)):
    """Skip onboarding and remove demo leads"""
    
    # Remove demo leads
    await db.leads.delete_many({
        "user_id": user["user_id"],
        "is_demo": True
    })
    
    # Mark onboarding as completed (skipped)
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "onboarding_completed": True,
            "onboarding_skipped": True,
            "onboarding_completed_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"success": True, "message": "Onboarding skipped"}

# ============ LEAD ROUTES ============

@api_router.post("/leads", response_model=LeadResponse)
async def create_lead(lead: LeadCreate, user: dict = Depends(get_current_user)):
    lead_id = f"lead_{uuid.uuid4().hex[:12]}"
    lead_data = lead.model_dump()
    
    # Check if this is the user's first real lead (remove demo leads)
    demo_leads = await db.leads.find({
        "user_id": user["user_id"],
        "is_demo": True
    }).to_list(100)
    
    if demo_leads:
        # User is adding their first real lead - remove demo leads
        await db.leads.delete_many({
            "user_id": user["user_id"],
            "is_demo": True
        })
        # Mark onboarding as complete
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "onboarding_completed": True,
                "onboarding_completed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        logger.info(f"Removed demo leads for user {user['user_id']} - first real lead added")
    
    # Ensure new leads have correct initial state
    lead_data["contact_status"] = "new"  # Always start as "new"
    lead_data["last_contacted"] = None   # Never auto-set last_contacted
    lead_data["is_demo"] = False  # Real lead, not demo
    
    # Auto-suggest follow-up date if not provided
    if not lead_data.get("follow_up_date"):
        rec = calculate_suggested_followup_date(
            situation=lead_data.get("situation"),
            is_after_contact=False,
            lead_temperature=lead_data.get("lead_temperature"),
            last_interaction=lead_data.get("last_interaction"),
            timeline=lead_data.get("timeline"),
        )
        lead_data["follow_up_date"] = rec["date"]
    
    lead_doc = {
        "lead_id": lead_id,
        "user_id": user["user_id"],
        **lead_data,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.leads.insert_one(lead_doc)
    
    # Create initial follow-up record in follow_ups collection
    if lead_data.get("follow_up_date"):
        followup_doc = {
            "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
            "lead_id": lead_id,
            "user_id": user["user_id"],
            "scheduled_for": lead_data["follow_up_date"],
            "completed_at": None,
            "status": FollowUpStatus.PENDING.value,
            "notes": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.follow_ups.insert_one(followup_doc)
    
    return LeadResponse(**_enrich_lead_response(lead_doc))

@api_router.get("/leads", response_model=List[LeadResponse])
async def get_leads(
    status: Optional[str] = None,
    situation: Optional[str] = None,
    lead_source: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {"user_id": user["user_id"]}
    if status:
        query["status"] = status
    if situation:
        query["situation"] = situation
    if lead_source:
        query["lead_source"] = lead_source
    
    leads = await db.leads.find(query, {"_id": 0}).to_list(1000)
    
    # Defensive check: fix mismatched contact_status
    for lead in leads:
        # If contact_status is "new" but last_contacted is set, fix it
        if lead.get("contact_status") == "new" and lead.get("last_contacted"):
            await db.leads.update_one(
                {"lead_id": lead["lead_id"]},
                {"$set": {"contact_status": "contacted"}}
            )
            lead["contact_status"] = "contacted"
        # If contact_status is missing, set it based on last_contacted
        if "contact_status" not in lead:
            new_status = "contacted" if lead.get("last_contacted") else "new"
            await db.leads.update_one(
                {"lead_id": lead["lead_id"]},
                {"$set": {"contact_status": new_status}}
            )
            lead["contact_status"] = new_status
    
    return [LeadResponse(**_enrich_lead_response(lead)) for lead in leads]

@api_router.get("/leads/dashboard")
async def get_dashboard_leads(user: dict = Depends(get_current_user)):
    """Get leads organized by follow-up urgency for dashboard"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    all_leads = await db.leads.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    # Defensive check: fix mismatched contact_status for all leads
    for lead in all_leads:
        needs_update = False
        if lead.get("contact_status") == "new" and lead.get("last_contacted"):
            lead["contact_status"] = "contacted"
            needs_update = True
        if "contact_status" not in lead:
            lead["contact_status"] = "contacted" if lead.get("last_contacted") else "new"
            needs_update = True
        if needs_update:
            await db.leads.update_one(
                {"lead_id": lead["lead_id"]},
                {"$set": {"contact_status": lead["contact_status"]}}
            )
    
    overdue = []
    today_list = []
    upcoming = []
    no_followup = []
    
    for lead in all_leads:
        follow_up = lead.get("follow_up_date")
        if not follow_up:
            no_followup.append(lead)
        elif follow_up < today:
            overdue.append(lead)
        elif follow_up == today:
            today_list.append(lead)
        else:
            upcoming.append(lead)
    
    # Sort overdue by date (oldest first)
    overdue.sort(key=lambda x: x.get("follow_up_date", ""))
    # Sort upcoming by date (soonest first)
    upcoming.sort(key=lambda x: x.get("follow_up_date", "9999-99-99"))
    
    return {
        "overdue": overdue,
        "today": today_list,
        "upcoming": upcoming[:10],  # Next 10 upcoming
        "no_followup": no_followup,
        "stats": {
            "total": len(all_leads),
            "overdue_count": len(overdue),
            "today_count": len(today_list),
            "upcoming_count": len(upcoming)
        }
    }

@api_router.get("/leads/{lead_id}", response_model=LeadResponse)
async def get_lead(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return LeadResponse(**_enrich_lead_response(lead))

@api_router.put("/leads/{lead_id}", response_model=LeadResponse)
async def update_lead(lead_id: str, lead_update: LeadUpdate, user: dict = Depends(get_current_user)):
    existing = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    update_data = {k: v for k, v in lead_update.model_dump().items() if v is not None}
    now = datetime.now(timezone.utc)
    
    if update_data:
        update_data["updated_at"] = now.isoformat()
        await db.leads.update_one(
            {"lead_id": lead_id},
            {"$set": update_data}
        )
        
        # If follow_up_date changed, create a new follow-up record
        if "follow_up_date" in update_data and update_data["follow_up_date"] != existing.get("follow_up_date"):
            # Cancel any pending follow-ups for this lead
            await db.follow_ups.update_many(
                {
                    "lead_id": lead_id,
                    "user_id": user["user_id"],
                    "status": FollowUpStatus.PENDING.value
                },
                {"$set": {
                    "status": "cancelled",
                    "updated_at": now.isoformat()
                }}
            )
            
            # Create new follow-up record
            followup_doc = {
                "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
                "lead_id": lead_id,
                "user_id": user["user_id"],
                "scheduled_for": update_data["follow_up_date"],
                "completed_at": None,
                "status": FollowUpStatus.PENDING.value,
                "notes": "Manually rescheduled",
                "created_at": now.isoformat(),
                "updated_at": now.isoformat()
            }
            await db.follow_ups.insert_one(followup_doc)
    
    updated = await db.leads.find_one({"lead_id": lead_id}, {"_id": 0})
    return LeadResponse(**_enrich_lead_response(updated))

@api_router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    result = await db.leads.delete_one(
        {"lead_id": lead_id, "user_id": user["user_id"]}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Also delete all follow-ups for this lead
    await db.follow_ups.delete_many({"lead_id": lead_id, "user_id": user["user_id"]})
    
    return {"message": "Lead deleted"}

@api_router.post("/leads/{lead_id}/mark-contacted")
async def mark_lead_contacted(lead_id: str, user: dict = Depends(get_current_user)):
    """Mark a lead as contacted and auto-suggest next follow-up date based on follow_up_count"""
    existing = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    
    # Get current follow_up_count and increment
    current_count = existing.get("follow_up_count", 0)
    new_count = current_count + 1
    
    # Calculate next follow-up date based on follow_up_count
    # If follow_up_count = 1 → +3 days
    # If follow_up_count = 2 → +5 days
    # If follow_up_count >= 3 → +7 days
    if new_count == 1:
        days_to_add = 3
    elif new_count == 2:
        days_to_add = 5
    else:
        days_to_add = 7
    
    next_followup = (now + timedelta(days=days_to_add)).strftime("%Y-%m-%d")
    
    # Complete any pending follow-ups for this lead in follow_ups collection
    await db.follow_ups.update_many(
        {
            "lead_id": lead_id,
            "user_id": user["user_id"],
            "status": FollowUpStatus.PENDING.value
        },
        {"$set": {
            "completed_at": now.isoformat(),
            "status": FollowUpStatus.COMPLETED.value,
            "updated_at": now.isoformat()
        }}
    )
    
    # Create new follow-up record for next scheduled date
    new_followup_doc = {
        "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "scheduled_for": next_followup,
        "completed_at": None,
        "status": FollowUpStatus.PENDING.value,
        "notes": f"Auto-scheduled after contact #{new_count}",
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    await db.follow_ups.insert_one(new_followup_doc)
    
    # Update lead - set contact_status to "contacted" along with other fields
    await db.leads.update_one(
        {"lead_id": lead_id},
        {"$set": {
            "contact_status": "contacted",  # Explicitly mark as contacted
            "last_contacted": today,
            "follow_up_date": next_followup,
            "follow_up_count": new_count,
            "updated_at": now.isoformat()
        }}
    )
    
    updated = await db.leads.find_one({"lead_id": lead_id}, {"_id": 0})
    
    # Format date for display
    next_date_formatted = datetime.strptime(next_followup, "%Y-%m-%d").strftime("%B %d")
    
    # Trigger FIS recalculation (async, non-blocking)
    asyncio.create_task(update_user_fis(user["user_id"], force=True))
    
    return {
        "lead": LeadResponse(**_enrich_lead_response(updated)),
        "next_followup_date": next_followup,
        "follow_up_count": new_count,
        "followup_id": new_followup_doc["followup_id"],
        "message": f"Follow-up recorded. Next reminder scheduled for {next_date_formatted}."
    }

# ============ AUTO-CONFIRM FOLLOW-UP ROUTES ============

# In-memory storage for undo tokens (expires after 10 seconds)
# In production, this could be Redis or a database collection with TTL
_undo_tokens = {}

async def get_ai_next_followup_recommendation(lead: dict, message_type: str, user: dict) -> dict:
    """Get AI recommendation for next follow-up date and reason"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import json
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        # Fallback to rule-based calculation
        return get_fallback_followup_recommendation(lead, message_type)
    
    lead_name = f"{lead['first_name']} {lead['last_name']}"
    situation = lead.get("situation", "Unknown")
    notes = lead.get("notes", "No notes")
    follow_up_count = lead.get("follow_up_count", 0) + 1
    
    # Message type affects timing
    if message_type == "sms":
        timing_context = "Text messages typically warrant faster follow-up (2-4 days)"
    elif message_type == "email":
        timing_context = "Emails typically warrant moderate follow-up timing (3-7 days)"
    else:
        timing_context = "Phone calls can have varied follow-up timing (3-7 days)"
    
    system_message = """You are an AI assistant helping real estate agents determine optimal follow-up timing.
Based on the lead's situation, engagement history, and the type of outreach just completed, recommend:
1. The optimal number of days until the next follow-up
2. A brief reason for this timing

Consider:
- Lead situation and urgency
- Number of previous contacts
- Type of message just sent
- Engagement patterns

Respond ONLY with valid JSON in this exact format:
{"days": 3, "reason": "Brief explanation of timing"}"""

    prompt = f"""A real estate agent just sent a {message_type} to this lead:

Lead: {lead_name}
Situation: {situation}
Notes: {notes}
Contact count: {follow_up_count} (including this one)
{timing_context}

What is the optimal number of days until the next follow-up?"""

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"followup_date_{uuid.uuid4().hex[:8]}",
            system_message=system_message
        ).with_model("openai", "gpt-5.2")
        
        response = await asyncio.wait_for(
            chat.send_message(UserMessage(text=prompt)),
            timeout=10.0
        )
        
        # Parse JSON response
        response_text = response.strip()
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
        response_text = response_text.strip()
        
        data = json.loads(response_text)
        days = min(max(int(data.get("days", 5)), 1), 30)  # Clamp between 1-30 days
        reason = data.get("reason", "Maintaining consistent follow-up schedule")
        
        return {"days": days, "reason": reason, "ai_powered": True}
        
    except Exception as e:
        logger.warning(f"AI recommendation failed: {e}, using fallback")
        return get_fallback_followup_recommendation(lead, message_type)

def get_fallback_followup_recommendation(lead: dict, message_type: str) -> dict:
    """Rule-based fallback for follow-up timing"""
    situation = lead.get("situation", "Unknown")
    follow_up_count = lead.get("follow_up_count", 0) + 1
    
    # Base days by situation
    base_days = {
        "Actively looking": 2,
        "Looking soon (30–90 days)": 5,
        "Just browsing": 10,
        "Past client / referral": 14,
        "Unknown": 5
    }.get(situation, 5)
    
    # Adjust by message type (SMS = faster, email = moderate)
    if message_type == "sms":
        base_days = max(base_days - 1, 2)
    elif message_type == "phone":
        base_days = max(base_days - 1, 3)
    
    # Adjust by contact count (more contacts = longer intervals)
    if follow_up_count >= 5:
        base_days += 3
    elif follow_up_count >= 3:
        base_days += 1
    
    reason = f"Based on {situation.lower() if situation != 'Unknown' else 'lead profile'} and {message_type} outreach"
    
    return {"days": base_days, "reason": reason, "ai_powered": False}

async def generate_followup_drafts(lead: dict, user: dict, reason: str = None) -> dict:
    """
    Pre-generate follow-up drafts for all formats (email, text, phone script).
    Returns dict with email_subject, email_body, text_body, phone_script, and reason.
    """
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import json
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    first_name = lead.get('first_name', 'there')
    situation = lead.get("situation", "Unknown")
    notes = lead.get("notes", "No notes")
    follow_up_count = lead.get("follow_up_count", 0)
    last_contacted = lead.get("last_contacted")
    last_sent = lead.get("last_sent_message", "")
    contact_status = lead.get("contact_status", "new")
    user_name = user.get("name", "").split()[0] if user.get("name") else "there"
    lead_type = lead.get("lead_type", "Unknown")
    price_range = lead.get("price_range", "Not specified")
    timeline = lead.get("timeline", "Not specified")
    motivation = lead.get("motivation", "")
    last_interaction = lead.get("last_interaction", "")
    lead_temperature = lead.get("lead_temperature", "Unknown")
    
    # Calculate days since last contact
    days_since = "unknown"
    if last_contacted:
        try:
            last_date = datetime.strptime(last_contacted, "%Y-%m-%d")
            days_since = (datetime.now() - last_date).days
        except:
            pass
    
    # Determine lead status for tone adjustment
    is_stale = days_since != "unknown" and days_since > 14
    is_new = follow_up_count == 0
    was_ignored = follow_up_count > 2 and contact_status == "new"
    notes_lower = (notes or "").lower()
    missed_meeting = "no show" in notes_lower or "missed" in notes_lower or "reschedule" in notes_lower
    
    # Determine follow-up reason
    if not reason:
        if follow_up_count == 0:
            reason = "First outreach to establish connection"
        elif situation == "Actively looking":
            reason = "Active buyer needs timely follow-up"
        elif is_stale:
            reason = f"Re-engage after {days_since} days"
        else:
            reason = "Maintain consistent follow-up cadence"
    
    # Build lead context for AI
    lead_context = f"""Lead Profile:
- Name: {lead_name} (First name: {first_name})
- Lead Type: {lead_type}
- Price Range: {price_range}
- Timeline: {timeline}
- Temperature: {lead_temperature}
- Situation: {situation}
- Motivation: {motivation if motivation else 'Not specified'}
- Last Interaction: {last_interaction if last_interaction else 'None recorded'}
- Notes: {notes}
- Follow-up count: {follow_up_count}
- Days since last contact: {days_since}
- Is stale (14+ days): {is_stale}
- Is new lead: {is_new}
- Previous attempts ignored: {was_ignored}
- Missed scheduled meeting: {missed_meeting}
- Last message sent: {last_sent[:200] if last_sent else 'None'}
- Agent name: {user_name}
- Follow-up reason: {reason}"""

    system_message = """You are the AI Follow-Up Engine for NudgeLead. Generate high-converting, natural follow-up messages for real estate leads.

=== EMAIL FORMAT ===
Generate TWO separate fields:
- "email_subject": 3-8 words max, sparks curiosity or relevance, never generic like "Following up"
- "email_body": Starts with greeting (e.g., "Hey Jimmy,"), 3-6 sentences, ends with soft CTA question

SUBJECT LINE RULES:
- 3-8 words only
- No spammy language, no ALL CAPS, no excessive punctuation, no emojis
- Focus on relevance or timing
- Good examples: "Still planning to move?", "Quick question about your timeline", "Homes moving fast right now"

EMAIL BODY RULES:
- Do NOT include "Subject:" inside the body
- Start with greeting using first name
- Professional but warm, confident, calm, helpful
- Light urgency if timing relevant (30-90 days, active market)
- Never desperate, no fluff
- End with soft call to action (question format)
- Sign with agent's first name only

=== TEXT FORMAT ===
Generate ONE field only:
- "text_body": Under 90 words, casual conversational tone, no formatting symbols

TEXT RULES:
- Direct and concise
- Casual but professional
- Light urgency if relevant
- End with soft CTA question
- Sign with agent's first name

=== PHONE SCRIPT ===
Generate confident, conversion-focused script with 7 sections:
1. OPENING: Confident opener assuming relationship
2. CONTEXT: Reference specific details from notes
3. ENGAGEMENT QUESTION: Direct, NOT "just checking in"
4. VALUE REINFORCEMENT: Create natural urgency
5. NEXT STEP ASK: Assumptive close
6. OBJECTION HANDLING: 3 quick confident responses
7. VOICEMAIL: Short, direct version

TONE RULES (ALL FORMATS):
- Sound human, not corporate
- Confident, calm, helpful
- Never desperate or uncertain
- Never say "just checking in" or "hope you're doing well"
- End with question format CTA

Output ONLY valid JSON:
{
  "email_subject": "Your 3-8 word subject line",
  "email_body": "Hey [Name],\\n\\nYour email body starting with greeting...",
  "text_body": "Your text message under 90 words...",
  "phone_script": "OPENING:\\n...\\n\\nCONTEXT:\\n...\\n\\nENGAGEMENT QUESTION:\\n...\\n\\nVALUE REINFORCEMENT:\\n...\\n\\nNEXT STEP:\\n...\\n\\nOBJECTION HANDLING:\\n...\\n\\nVOICEMAIL:\\n...",
  "reason": "Brief reason for follow-up"
}"""

    prompt = f"""Generate follow-up messages for this lead:

{lead_context}

Important context adjustments:
- If lead is STALE: Increase urgency slightly, be more direct about reconnecting
- If lead is NEW: Be more consultative, focus on understanding needs
- If PREVIOUS ATTEMPTS IGNORED: Be slightly more direct, emphasize value
- If MISSED MEETING: Confidently reschedule without being passive-aggressive

Create messages that feel natural and professional — like a top performer, not a generic rep."""

    try:
        if not api_key:
            raise ValueError("No API key")
        
        chat = LlmChat(
            api_key=api_key,
            session_id=f"draft_gen_{uuid.uuid4().hex[:8]}",
            system_message=system_message
        ).with_model("openai", "gpt-5.2")
        
        response = await asyncio.wait_for(
            chat.send_message(UserMessage(text=prompt)),
            timeout=15.0
        )
        
        # Parse JSON response
        response_text = response.strip()
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
        response_text = response_text.strip()
        
        data = json.loads(response_text)
        
        # Build email_draft combining subject and body for backward compatibility
        email_subject = data.get("email_subject", "Quick follow-up")
        email_body = data.get("email_body", "")
        
        return {
            "email_subject": email_subject,
            "email_body": email_body,
            "email_draft": email_body,  # Backward compatibility
            "text_body": data.get("text_body", ""),
            "text_draft": data.get("text_body", ""),  # Backward compatibility
            "phone_script": data.get("phone_script", ""),
            "reason": data.get("reason", reason),
            "ai_powered": True
        }
        
    except Exception as e:
        logger.warning(f"Draft generation failed: {e}, using fallback")
        return generate_fallback_drafts(lead, user_name, reason)

def generate_fallback_drafts(lead: dict, user_name: str, reason: str) -> dict:
    """Generate confident, sales-driven fallback drafts when AI is unavailable"""
    first_name = lead.get("first_name", "there")
    situation = lead.get("situation") or ""
    notes = lead.get("notes") or ""
    
    # Determine context for messages
    if "actively" in situation.lower():
        urgency_trigger = "rates and inventory are shifting quickly"
        context_ref = "your active home search"
        subject_line = "Still looking for a home?"
    elif "pre-approved" in notes.lower() or "preapproved" in notes.lower():
        urgency_trigger = "your pre-approval window"
        context_ref = "your pre-approval and next steps"
        subject_line = "Quick question about your timeline"
    elif "looking" in situation.lower():
        urgency_trigger = "the best listings go fast"
        context_ref = "finding the right property"
        subject_line = "Homes moving fast right now"
    else:
        urgency_trigger = "timing in this market"
        context_ref = "your real estate plans"
        subject_line = "Want to see what's available?"
    
    # Email - separate subject and body
    email_subject = subject_line
    email_body = f"""Hey {first_name},

I've got some updates on {context_ref} I wanted to share with you.

The market's been moving — would love to catch up and make sure you're seeing the right opportunities. When works best for a quick call this week?

{user_name}"""

    # Text - under 90 words, casual, ends with question
    text_body = f"Hey {first_name}, wanted to touch base about {context_ref}. Got a few minutes to chat today or tomorrow? - {user_name}"
    
    # Phone script - full 7-section format
    phone_script = f"""OPENING:
"Hey {first_name}, it's {user_name} — wanted to quickly follow up on {context_ref}."

CONTEXT:
"Last time we spoke, you mentioned [reference specific detail from your notes]. Just wanted to see where things stand."

ENGAGEMENT QUESTION:
"Where are you at with that right now?"

VALUE REINFORCEMENT:
"Most people in your situation want to move forward while {urgency_trigger}. I want to make sure you're in a good position."

NEXT STEP:
"Does it make sense to get something on the calendar while we're talking? I've got availability this week."

OBJECTION HANDLING:
• If "I'm busy": "No problem — what's a better time later today or tomorrow?"
• If "Still thinking about it": "Totally fair — what's the main thing you're weighing right now?"
• If "Need to talk to my partner/spouse": "Got it — when would be a good time for us to reconnect after that conversation?"

VOICEMAIL:
"Hey {first_name}, it's {user_name}. Quick follow-up on {context_ref}. Give me a call back when you get a chance — or I'll try you again soon.\""""
    
    return {
        "email_subject": email_subject,
        "email_body": email_body,
        "email_draft": email_body,  # Backward compatibility
        "text_body": text_body,
        "text_draft": text_body,  # Backward compatibility
        "phone_script": phone_script,
        "reason": reason or "Regular follow-up",
        "ai_powered": False
    }


async def pregenerate_lead_drafts(lead_id: str, user_id: str, reason: str = None):
    """Background task to pre-generate drafts for a lead"""
    try:
        lead = await db.leads.find_one({"lead_id": lead_id, "user_id": user_id}, {"_id": 0})
        if not lead:
            return
        
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        if not user:
            return
        
        drafts = await generate_followup_drafts(lead, user, reason)
        now = datetime.now(timezone.utc)
        
        # Update lead with drafts
        await db.leads.update_one(
            {"lead_id": lead_id},
            {"$set": {
                "next_email_draft": drafts["email_draft"],
                "next_text_draft": drafts["text_draft"],
                "next_phone_script": drafts["phone_script"],
                "draft_generated_at": now.isoformat(),
                "draft_reason": drafts["reason"]
            }}
        )
        
        # Track analytics
        await db.analytics_events.insert_one({
            "event_id": f"evt_{uuid.uuid4().hex[:12]}",
            "event_name": "draft_pregenerated",
            "user_id": user_id,
            "lead_id": lead_id,
            "ai_powered": drafts.get("ai_powered", False),
            "created_at": now.isoformat()
        })
        
        logger.info(f"Pre-generated drafts for lead {lead_id}")
        
    except Exception as e:
        logger.error(f"Failed to pre-generate drafts for lead {lead_id}: {e}")

@api_router.post("/leads/{lead_id}/auto-confirm-followup", response_model=AutoConfirmResponse)
async def auto_confirm_followup(
    lead_id: str,
    request: AutoConfirmRequest,
    user: dict = Depends(get_current_user)
):
    """
    Automatically confirm a follow-up was sent and schedule the next one.
    Called when user clicks "Open in Email", "Open in Text", or "Copy Message".
    Returns an undo token valid for 10 seconds.
    """
    # Get the lead
    existing = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    
    # Store previous state for potential undo
    previous_state = {
        "lead_id": lead_id,
        "last_contacted": existing.get("last_contacted"),
        "follow_up_date": existing.get("follow_up_date"),
        "follow_up_count": existing.get("follow_up_count", 0),
        "contact_status": existing.get("contact_status", "new"),
    }
    
    # Get current FIS score before update
    fis_before = await db.fis_scores.find_one({"user_id": user["user_id"]}, {"_id": 0})
    score_before = fis_before.get("score", 70) if fis_before else 70
    
    # Get AI recommendation for next follow-up
    recommendation = await get_ai_next_followup_recommendation(
        existing, request.message_type, user
    )
    
    next_followup = (now + timedelta(days=recommendation["days"])).strftime("%Y-%m-%d")
    new_count = previous_state["follow_up_count"] + 1
    
    # Complete any pending follow-ups for this lead
    completed_followups = await db.follow_ups.find(
        {
            "lead_id": lead_id,
            "user_id": user["user_id"],
            "status": FollowUpStatus.PENDING.value
        },
        {"_id": 0}
    ).to_list(100)
    
    await db.follow_ups.update_many(
        {
            "lead_id": lead_id,
            "user_id": user["user_id"],
            "status": FollowUpStatus.PENDING.value
        },
        {"$set": {
            "completed_at": now.isoformat(),
            "status": FollowUpStatus.COMPLETED.value,
            "updated_at": now.isoformat()
        }}
    )
    
    # Create new follow-up record
    new_followup_doc = {
        "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "scheduled_for": next_followup,
        "completed_at": None,
        "status": FollowUpStatus.PENDING.value,
        "notes": f"Auto-scheduled after {request.message_type} (contact #{new_count})",
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    await db.follow_ups.insert_one(new_followup_doc)
    
    # Update lead
    await db.leads.update_one(
        {"lead_id": lead_id},
        {"$set": {
            "contact_status": "contacted",
            "last_contacted": today,
            "follow_up_date": next_followup,
            "follow_up_count": new_count,
            "last_sent_message": request.message_preview[:500] if request.message_preview else None,
            "updated_at": now.isoformat(),
            # Clear old drafts - will be regenerated
            "next_email_draft": None,
            "next_text_draft": None,
            "next_phone_script": None,
            "draft_generated_at": None
        }}
    )
    
    # Trigger draft pre-generation for next follow-up (background task)
    asyncio.create_task(pregenerate_lead_drafts(
        lead_id, 
        user["user_id"], 
        recommendation["reason"]
    ))
    
    # Create activity log entry
    activity_id = f"act_{uuid.uuid4().hex[:12]}"
    activity_log = {
        "activity_id": activity_id,
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "activity_type": "followup_sent",
        "message_type": request.message_type,
        "message_preview": request.message_preview[:100] if request.message_preview else None,
        "metadata": {
            "ai_powered": recommendation.get("ai_powered", False),
            "follow_up_reason": recommendation["reason"],
            "next_followup_date": next_followup,
            "contact_number": new_count
        },
        "created_at": now.isoformat()
    }
    await db.activity_logs.insert_one(activity_log)
    
    # Track analytics event
    analytics_event = {
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "auto_followup_logged",
        "user_id": user["user_id"],
        "lead_id": lead_id,
        "message_type": request.message_type,
        "intelligence_score_before": score_before,
        "next_followup_date": next_followup,
        "created_at": now.isoformat()
    }
    await db.analytics_events.insert_one(analytics_event)
    
    # Trigger FIS recalculation
    asyncio.create_task(update_user_fis(user["user_id"], force=True))
    
    # Get updated FIS score
    await asyncio.sleep(0.1)  # Brief pause for FIS update
    fis_after = await db.fis_scores.find_one({"user_id": user["user_id"]}, {"_id": 0})
    score_after = fis_after.get("score", score_before) if fis_after else score_before
    
    # Generate undo token
    undo_token = f"undo_{uuid.uuid4().hex}"
    
    # Store undo state (expires in 10 seconds in cleanup, but we check on undo)
    _undo_tokens[undo_token] = {
        "previous_state": previous_state,
        "completed_followups": [fu.get("followup_id") for fu in completed_followups],
        "new_followup_id": new_followup_doc["followup_id"],
        "activity_id": activity_id,
        "analytics_event_id": analytics_event["event_id"],
        "user_id": user["user_id"],
        "created_at": now.isoformat(),
        "expires_at": (now + timedelta(seconds=10)).isoformat()
    }
    
    # Format date for display
    next_date_formatted = datetime.strptime(next_followup, "%Y-%m-%d").strftime("%B %d")
    
    return AutoConfirmResponse(
        success=True,
        undo_token=undo_token,
        next_followup_date=next_followup,
        next_followup_formatted=next_date_formatted,
        follow_up_reason=recommendation["reason"],
        intelligence_score=score_after,
        score_change=score_after - score_before,
        message=f"Follow-up logged. Next touch scheduled for {next_date_formatted}."
    )

@api_router.post("/leads/{lead_id}/undo-followup")
async def undo_followup(
    lead_id: str,
    request: UndoFollowUpRequest,
    user: dict = Depends(get_current_user)
):
    """
    Undo an auto-confirmed follow-up within the undo window (10 seconds).
    Restores all previous state and removes activity logs.
    """
    undo_data = _undo_tokens.get(request.undo_token)
    
    if not undo_data:
        raise HTTPException(status_code=400, detail="Undo token expired or invalid")
    
    # Verify the token belongs to this user
    if undo_data["user_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    # Check if token has expired
    expires_at = datetime.fromisoformat(undo_data["expires_at"])
    if datetime.now(timezone.utc) > expires_at:
        del _undo_tokens[request.undo_token]
        raise HTTPException(status_code=400, detail="Undo window has expired")
    
    now = datetime.now(timezone.utc)
    previous_state = undo_data["previous_state"]
    
    # Restore lead to previous state
    await db.leads.update_one(
        {"lead_id": lead_id},
        {"$set": {
            "last_contacted": previous_state["last_contacted"],
            "follow_up_date": previous_state["follow_up_date"],
            "follow_up_count": previous_state["follow_up_count"],
            "contact_status": previous_state["contact_status"],
            "updated_at": now.isoformat()
        }}
    )
    
    # Restore previously completed follow-ups to pending
    for followup_id in undo_data.get("completed_followups", []):
        await db.follow_ups.update_one(
            {"followup_id": followup_id},
            {"$set": {
                "completed_at": None,
                "status": FollowUpStatus.PENDING.value,
                "updated_at": now.isoformat()
            }}
        )
    
    # Delete the newly created follow-up
    await db.follow_ups.delete_one({"followup_id": undo_data["new_followup_id"]})
    
    # Delete the activity log entry
    await db.activity_logs.delete_one({"activity_id": undo_data["activity_id"]})
    
    # Update analytics event to mark as undone
    await db.analytics_events.update_one(
        {"event_id": undo_data["analytics_event_id"]},
        {"$set": {"undone": True, "undone_at": now.isoformat()}}
    )
    
    # Track undo analytics event
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "auto_followup_undo",
        "user_id": user["user_id"],
        "lead_id": lead_id,
        "original_event_id": undo_data["analytics_event_id"],
        "created_at": now.isoformat()
    })
    
    # Remove the undo token
    del _undo_tokens[request.undo_token]
    
    # Trigger FIS recalculation
    asyncio.create_task(update_user_fis(user["user_id"], force=True))
    
    return {"success": True, "message": "Follow-up undone successfully"}

# ============ DRAFT MANAGEMENT ROUTES ============

@api_router.get("/leads/{lead_id}/drafts")
async def get_lead_drafts(
    lead_id: str,
    user: dict = Depends(get_current_user)
):
    """
    Get pre-generated drafts for a lead.
    If drafts are stale (>72 hours) or missing, regenerate them.
    """
    lead = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    needs_refresh = False
    
    # Check if drafts exist
    if not lead.get("next_email_draft"):
        needs_refresh = True
    
    # Check if drafts are stale (>72 hours)
    draft_generated_at = lead.get("draft_generated_at")
    if draft_generated_at:
        try:
            generated_time = datetime.fromisoformat(draft_generated_at.replace("Z", "+00:00"))
            if generated_time.tzinfo is None:
                generated_time = generated_time.replace(tzinfo=timezone.utc)
            hours_old = (now - generated_time).total_seconds() / 3600
            if hours_old > 72:
                needs_refresh = True
        except:
            needs_refresh = True
    else:
        needs_refresh = True
    
    # Regenerate if needed
    if needs_refresh:
        drafts = await generate_followup_drafts(lead, user)
        
        # Update lead with new drafts
        await db.leads.update_one(
            {"lead_id": lead_id},
            {"$set": {
                "next_email_subject": drafts.get("email_subject", "Quick follow-up"),
                "next_email_draft": drafts["email_draft"],
                "next_text_draft": drafts["text_draft"],
                "next_phone_script": drafts["phone_script"],
                "draft_generated_at": now.isoformat(),
                "draft_reason": drafts["reason"]
            }}
        )
        
        # Track analytics
        await db.analytics_events.insert_one({
            "event_id": f"evt_{uuid.uuid4().hex[:12]}",
            "event_name": "draft_pregenerated",
            "user_id": user["user_id"],
            "lead_id": lead_id,
            "trigger": "on_demand",
            "created_at": now.isoformat()
        })
        
        return {
            "email_subject": drafts.get("email_subject", "Quick follow-up"),
            "email_draft": drafts["email_draft"],
            "text_draft": drafts["text_draft"],
            "phone_script": drafts["phone_script"],
            "reason": drafts["reason"],
            "generated_at": now.isoformat(),
            "freshly_generated": True
        }
    
    return {
        "email_subject": lead.get("next_email_subject", "Quick follow-up"),
        "email_draft": lead.get("next_email_draft", ""),
        "text_draft": lead.get("next_text_draft", ""),
        "phone_script": lead.get("next_phone_script", ""),
        "reason": lead.get("draft_reason", ""),
        "generated_at": lead.get("draft_generated_at"),
        "freshly_generated": False
    }

@api_router.post("/leads/{lead_id}/drafts/refresh")
async def refresh_lead_drafts(
    lead_id: str,
    user: dict = Depends(get_current_user)
):
    """
    Force regenerate drafts for a lead.
    """
    lead = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    drafts = await generate_followup_drafts(lead, user)
    
    # Update lead with new drafts
    await db.leads.update_one(
        {"lead_id": lead_id},
        {"$set": {
            "next_email_subject": drafts.get("email_subject", "Quick follow-up"),
            "next_email_draft": drafts["email_draft"],
            "next_text_draft": drafts["text_draft"],
            "next_phone_script": drafts["phone_script"],
            "draft_generated_at": now.isoformat(),
            "draft_reason": drafts["reason"]
        }}
    )
    
    # Track analytics
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "draft_pregenerated",
        "user_id": user["user_id"],
        "lead_id": lead_id,
        "trigger": "manual_refresh",
        "created_at": now.isoformat()
    })
    
    return {
        "email_subject": drafts.get("email_subject", "Quick follow-up"),
        "email_draft": drafts["email_draft"],
        "text_draft": drafts["text_draft"],
        "phone_script": drafts["phone_script"],
        "reason": drafts["reason"],
        "generated_at": now.isoformat()
    }

@api_router.post("/leads/{lead_id}/drafts/track-format-switch")
async def track_format_switch(
    lead_id: str,
    from_format: str,
    to_format: str,
    user: dict = Depends(get_current_user)
):
    """Track when user switches between draft formats."""
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "draft_format_switched",
        "user_id": user["user_id"],
        "lead_id": lead_id,
        "from_format": from_format,
        "to_format": to_format,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    return {"success": True}

# ============ MOMENTUM MODE ROUTES ============

# In-memory storage for active momentum sessions
_momentum_sessions = {}

class MomentumSessionResponse(BaseModel):
    total_followups: int
    estimated_minutes: int
    leads: list
    has_overdue: bool
    has_action_needed: bool
    message: str

class MomentumStartResponse(BaseModel):
    session_id: str
    total_followups: int
    started_at: str

class MomentumCompleteResponse(BaseModel):
    total_completed: int
    duration_seconds: int
    message: str

@api_router.get("/momentum/session")
async def get_momentum_session(user: dict = Depends(get_current_user)):
    """
    Get today's Momentum Mode session data.
    Returns leads due today and overdue leads, with estimated completion time.
    """
    # Get user's timezone
    user_doc = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    user_tz_str = user_doc.get("timezone", "America/Denver") if user_doc else "America/Denver"
    
    try:
        user_tz = pytz.timezone(user_tz_str)
    except:
        user_tz = pytz.timezone("America/Denver")
    
    now = datetime.now(user_tz)
    today = now.strftime("%Y-%m-%d")
    
    # Get all leads for this user
    all_leads = await db.leads.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    # Filter leads for momentum mode:
    # - Overdue leads (follow_up_date < today)
    # - Today's scheduled follow-ups (follow_up_date = today)
    # - Exclude Closed Won, Closed Lost
    momentum_leads = []
    has_overdue = False
    has_action_needed = False
    
    for lead in all_leads:
        status = lead.get("status", "New")
        if status in ["Closed Won", "Closed Lost"]:
            continue
        
        follow_up_date = lead.get("follow_up_date")
        if not follow_up_date:
            continue
        
        # Check if overdue or due today
        if follow_up_date < today:
            lead["momentum_priority"] = 1  # Overdue - highest priority
            lead["priority_label"] = "overdue"
            has_overdue = True
            momentum_leads.append(lead)
        elif follow_up_date == today:
            # Check if action needed (e.g., actively looking situation)
            situation = lead.get("situation", "")
            if situation == "Actively looking":
                lead["momentum_priority"] = 2  # Action needed
                lead["priority_label"] = "action_needed"
                has_action_needed = True
            else:
                lead["momentum_priority"] = 3  # Regular today
                lead["priority_label"] = "today"
            momentum_leads.append(lead)
    
    # Sort by priority
    momentum_leads.sort(key=lambda x: x.get("momentum_priority", 99))
    
    # Calculate estimated time (90 seconds per follow-up)
    total_followups = len(momentum_leads)
    estimated_seconds = total_followups * 90
    estimated_minutes = max(1, round(estimated_seconds / 60)) if total_followups > 0 else 0
    
    # Generate encouraging message
    if total_followups == 0:
        message = "You're clear for today. Momentum maintained."
    elif total_followups == 1:
        message = "Just one quick follow-up today. Easy win!"
    elif total_followups <= 3:
        message = f"Quick session ahead — {total_followups} follow-ups in ~{estimated_minutes} minutes."
    else:
        message = f"Stay consistent — {total_followups} follow-ups, about {estimated_minutes} minutes."
    
    # Prepare lead data for frontend with pre-generated drafts
    leads_data = []
    for lead in momentum_leads:
        leads_data.append({
            "lead_id": lead["lead_id"],
            "first_name": lead.get("first_name", ""),
            "last_name": lead.get("last_name", ""),
            "email": lead.get("email"),
            "phone": lead.get("phone"),
            "situation": lead.get("situation"),
            "notes": lead.get("notes"),
            "follow_up_date": lead.get("follow_up_date"),
            "last_contacted": lead.get("last_contacted"),
            "follow_up_count": lead.get("follow_up_count", 0),
            "priority_label": lead.get("priority_label", "today"),
            "contact_status": lead.get("contact_status", "new"),
            # Pre-generated drafts
            "email_draft": lead.get("next_email_draft"),
            "text_draft": lead.get("next_text_draft"),
            "phone_script": lead.get("next_phone_script"),
            "draft_reason": lead.get("draft_reason"),
            "draft_generated_at": lead.get("draft_generated_at")
        })
    
    return {
        "total_followups": total_followups,
        "estimated_minutes": estimated_minutes,
        "leads": leads_data,
        "has_overdue": has_overdue,
        "has_action_needed": has_action_needed,
        "message": message
    }

@api_router.post("/momentum/start")
async def start_momentum_session(user: dict = Depends(get_current_user)):
    """
    Start a new Momentum Mode session.
    Tracks analytics and returns session ID.
    """
    now = datetime.now(timezone.utc)
    session_id = f"mom_{uuid.uuid4().hex[:12]}"
    
    # Get session data
    session_data = await get_momentum_session(user)
    
    # Store session for completion tracking
    _momentum_sessions[session_id] = {
        "user_id": user["user_id"],
        "started_at": now.isoformat(),
        "total_followups": session_data["total_followups"],
        "completed_count": 0,
        "lead_ids": [lead["lead_id"] for lead in session_data["leads"]]
    }
    
    # Track analytics event
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "momentum_session_started",
        "user_id": user["user_id"],
        "session_id": session_id,
        "followups_count": session_data["total_followups"],
        "created_at": now.isoformat()
    })
    
    return {
        "session_id": session_id,
        "total_followups": session_data["total_followups"],
        "started_at": now.isoformat()
    }

@api_router.post("/momentum/followup-completed")
async def momentum_followup_completed(
    session_id: str,
    lead_id: str,
    user: dict = Depends(get_current_user)
):
    """
    Track completion of a single follow-up within a momentum session.
    """
    session = _momentum_sessions.get(session_id)
    if session and session["user_id"] == user["user_id"]:
        session["completed_count"] = session.get("completed_count", 0) + 1
    
    now = datetime.now(timezone.utc)
    
    # Track analytics event
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "momentum_followup_completed",
        "user_id": user["user_id"],
        "session_id": session_id,
        "lead_id": lead_id,
        "created_at": now.isoformat()
    })
    
    return {"success": True}

@api_router.post("/momentum/complete")
async def complete_momentum_session(
    session_id: str,
    user: dict = Depends(get_current_user)
):
    """
    Complete a Momentum Mode session.
    Calculates duration and tracks analytics.
    """
    session = _momentum_sessions.get(session_id)
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if session["user_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    now = datetime.now(timezone.utc)
    started_at = datetime.fromisoformat(session["started_at"])
    duration_seconds = int((now - started_at).total_seconds())
    total_completed = session.get("completed_count", 0)
    
    # Track analytics event
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_name": "momentum_session_completed",
        "user_id": user["user_id"],
        "session_id": session_id,
        "total_completed": total_completed,
        "duration_seconds": duration_seconds,
        "created_at": now.isoformat()
    })
    
    # Clean up session
    del _momentum_sessions[session_id]
    
    # Generate completion message
    if total_completed == 0:
        message = "Session ended. Come back when you're ready!"
    elif total_completed == 1:
        message = "One follow-up done. Momentum started!"
    else:
        message = f"Momentum built! {total_completed} follow-ups completed."
    
    return {
        "total_completed": total_completed,
        "duration_seconds": duration_seconds,
        "message": message
    }

# ============ FIS (FOLLOW-UP INTELLIGENCE SCORE) ROUTES ============

@api_router.get("/fis", response_model=FISResponse)
async def get_user_fis(user: dict = Depends(get_current_user)):
    """Get the current user's Follow-Up Intelligence Score"""
    fis_data = await update_user_fis(user["user_id"])
    return FISResponse(**fis_data)

@api_router.post("/fis/recalculate", response_model=FISResponse)
async def recalculate_user_fis(user: dict = Depends(get_current_user)):
    """Force recalculation of the user's FIS"""
    fis_data = await update_user_fis(user["user_id"])
    return FISResponse(**fis_data)

# ============ FOLLOW-UPS ROUTES ============

@api_router.get("/follow-ups", response_model=List[FollowUpResponse])
async def get_follow_ups(
    lead_id: Optional[str] = None,
    status: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """Get all follow-ups for the current user, optionally filtered by lead_id or status"""
    query = {"user_id": user["user_id"]}
    if lead_id:
        query["lead_id"] = lead_id
    if status:
        query["status"] = status
    
    follow_ups = await db.follow_ups.find(query, {"_id": 0}).sort("scheduled_for", 1).to_list(1000)
    return [FollowUpResponse(**fu) for fu in follow_ups]

@api_router.get("/follow-ups/pending")
async def get_pending_follow_ups(user: dict = Depends(get_current_user)):
    """Get pending follow-ups organized by urgency (overdue, today, upcoming)"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    pending = await db.follow_ups.find(
        {"user_id": user["user_id"], "status": FollowUpStatus.PENDING.value},
        {"_id": 0}
    ).to_list(1000)
    
    overdue = []
    today_list = []
    upcoming = []
    
    for fu in pending:
        scheduled = fu.get("scheduled_for", "")
        if scheduled < today:
            overdue.append(fu)
        elif scheduled == today:
            today_list.append(fu)
        else:
            upcoming.append(fu)
    
    # Sort each list
    overdue.sort(key=lambda x: x.get("scheduled_for", ""))
    upcoming.sort(key=lambda x: x.get("scheduled_for", ""))
    
    return {
        "overdue": [FollowUpResponse(**fu) for fu in overdue],
        "today": [FollowUpResponse(**fu) for fu in today_list],
        "upcoming": [FollowUpResponse(**fu) for fu in upcoming],
        "stats": {
            "overdue_count": len(overdue),
            "today_count": len(today_list),
            "upcoming_count": len(upcoming),
            "total_pending": len(pending)
        }
    }

@api_router.get("/follow-ups/{followup_id}", response_model=FollowUpResponse)
async def get_follow_up(followup_id: str, user: dict = Depends(get_current_user)):
    """Get a specific follow-up by ID"""
    follow_up = await db.follow_ups.find_one(
        {"followup_id": followup_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not follow_up:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    return FollowUpResponse(**follow_up)

@api_router.post("/follow-ups", response_model=FollowUpResponse)
async def create_follow_up(follow_up: FollowUpCreate, user: dict = Depends(get_current_user)):
    """Create a new follow-up for a lead"""
    # Verify lead exists and belongs to user
    lead = await db.leads.find_one(
        {"lead_id": follow_up.lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    followup_doc = {
        "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
        "lead_id": follow_up.lead_id,
        "user_id": user["user_id"],
        "scheduled_for": follow_up.scheduled_for,
        "completed_at": None,
        "status": FollowUpStatus.PENDING.value,
        "notes": follow_up.notes,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    await db.follow_ups.insert_one(followup_doc)
    
    # Also update lead's follow_up_date for backwards compatibility
    await db.leads.update_one(
        {"lead_id": follow_up.lead_id},
        {"$set": {
            "follow_up_date": follow_up.scheduled_for,
            "updated_at": now.isoformat()
        }}
    )
    
    return FollowUpResponse(**{k: v for k, v in followup_doc.items() if k != "_id"})

@api_router.put("/follow-ups/{followup_id}", response_model=FollowUpResponse)
async def update_follow_up(followup_id: str, update: FollowUpUpdate, user: dict = Depends(get_current_user)):
    """Update a follow-up (reschedule or add notes)"""
    existing = await db.follow_ups.find_one(
        {"followup_id": followup_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No update data provided")
    
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.follow_ups.update_one(
        {"followup_id": followup_id},
        {"$set": update_data}
    )
    
    # If scheduled_for changed, also update lead's follow_up_date
    if "scheduled_for" in update_data:
        await db.leads.update_one(
            {"lead_id": existing["lead_id"]},
            {"$set": {
                "follow_up_date": update_data["scheduled_for"],
                "updated_at": update_data["updated_at"]
            }}
        )
    
    updated = await db.follow_ups.find_one({"followup_id": followup_id}, {"_id": 0})
    return FollowUpResponse(**updated)

@api_router.post("/follow-ups/{followup_id}/complete")
async def complete_follow_up(followup_id: str, user: dict = Depends(get_current_user)):
    """Mark a specific follow-up as completed"""
    existing = await db.follow_ups.find_one(
        {"followup_id": followup_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    
    if existing["status"] == FollowUpStatus.COMPLETED.value:
        raise HTTPException(status_code=400, detail="Follow-up already completed")
    
    now = datetime.now(timezone.utc)
    
    await db.follow_ups.update_one(
        {"followup_id": followup_id},
        {"$set": {
            "completed_at": now.isoformat(),
            "status": FollowUpStatus.COMPLETED.value,
            "updated_at": now.isoformat()
        }}
    )
    
    updated = await db.follow_ups.find_one({"followup_id": followup_id}, {"_id": 0})
    
    # Trigger FIS recalculation
    asyncio.create_task(update_user_fis(user["user_id"], force=True))
    
    return {
        "follow_up": FollowUpResponse(**updated),
        "message": "Follow-up marked as completed"
    }

@api_router.delete("/follow-ups/{followup_id}")
async def delete_follow_up(followup_id: str, user: dict = Depends(get_current_user)):
    """Soft-delete a follow-up (marks as canceled instead of removing)"""
    existing = await db.follow_ups.find_one(
        {"followup_id": followup_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    
    # Check if it's being deleted while overdue (for FIS tracking)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    is_overdue = existing.get("status") == FollowUpStatus.PENDING.value and existing.get("scheduled_for", "") < today
    
    # Soft-delete: set status to canceled instead of removing
    now = datetime.now(timezone.utc)
    await db.follow_ups.update_one(
        {"followup_id": followup_id},
        {"$set": {
            "status": FollowUpStatus.CANCELED.value,
            "canceled_at": now.isoformat(),
            "canceled_while_overdue": is_overdue,
            "updated_at": now.isoformat()
        }}
    )
    
    # Trigger FIS recalculation
    asyncio.create_task(update_user_fis(user["user_id"], force=True))
    return {"message": "Follow-up canceled"}

@api_router.post("/follow-ups/{followup_id}/snooze")
async def snooze_follow_up(followup_id: str, snooze: SnoozeRequest, user: dict = Depends(get_current_user)):
    """
    Snooze a follow-up for a short period without negatively impacting FIS score.
    Options: 1 hour, 4 hours, or tomorrow morning (9 AM user's timezone).
    """
    existing = await db.follow_ups.find_one(
        {"followup_id": followup_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    
    if existing["status"] != FollowUpStatus.PENDING.value:
        raise HTTPException(status_code=400, detail="Can only snooze pending follow-ups")
    
    # Get user's timezone
    user_doc = await db.users.find_one({"user_id": user["user_id"]}, {"timezone": 1})
    user_tz = pytz.timezone(user_doc.get("timezone", "America/Denver"))
    now_user = datetime.now(user_tz)
    
    # Calculate new scheduled time based on snooze option
    if snooze.duration == SnoozeOption.ONE_HOUR:
        new_time = now_user + timedelta(hours=1)
        snooze_label = "1 hour"
    elif snooze.duration == SnoozeOption.FOUR_HOURS:
        new_time = now_user + timedelta(hours=4)
        snooze_label = "4 hours"
    else:  # tomorrow
        # Tomorrow at 9 AM in user's timezone
        tomorrow = now_user + timedelta(days=1)
        new_time = tomorrow.replace(hour=9, minute=0, second=0, microsecond=0)
        snooze_label = "tomorrow morning"
    
    # Convert to date string for scheduled_for (YYYY-MM-DD)
    new_scheduled_for = new_time.strftime("%Y-%m-%d")
    
    now_utc = datetime.now(timezone.utc)
    
    await db.follow_ups.update_one(
        {"followup_id": followup_id},
        {"$set": {
            "scheduled_for": new_scheduled_for,
            "snoozed_at": now_utc.isoformat(),
            "snoozed_until": new_time.isoformat(),
            "snooze_count": existing.get("snooze_count", 0) + 1,
            "updated_at": now_utc.isoformat()
        }}
    )
    
    # Also update the lead's follow_up_date
    await db.leads.update_one(
        {"lead_id": existing["lead_id"]},
        {"$set": {
            "follow_up_date": new_scheduled_for,
            "updated_at": now_utc.isoformat()
        }}
    )
    
    updated = await db.follow_ups.find_one({"followup_id": followup_id}, {"_id": 0})
    
    return {
        "follow_up": FollowUpResponse(**updated),
        "message": f"Follow-up snoozed for {snooze_label}",
        "new_scheduled_for": new_scheduled_for,
        "snoozed_until": new_time.isoformat()
    }

@api_router.post("/leads/{lead_id}/snooze")
async def snooze_lead_follow_up(lead_id: str, snooze: SnoozeRequest, user: dict = Depends(get_current_user)):
    """
    Snooze the current pending follow-up for a lead.
    This is a convenience endpoint that finds the pending follow-up and snoozes it.
    """
    # Find the pending follow-up for this lead
    existing = await db.follow_ups.find_one(
        {
            "lead_id": lead_id, 
            "user_id": user["user_id"],
            "status": FollowUpStatus.PENDING.value
        },
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="No pending follow-up found for this lead")
    
    # Delegate to the main snooze endpoint logic
    return await snooze_follow_up(existing["followup_id"], snooze, user)

@api_router.get("/leads/{lead_id}/follow-ups", response_model=List[FollowUpResponse])
async def get_lead_follow_ups(lead_id: str, user: dict = Depends(get_current_user)):
    """Get all follow-ups for a specific lead (excludes canceled)"""
    lead = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Exclude canceled follow-ups from normal listing
    follow_ups = await db.follow_ups.find(
        {
            "lead_id": lead_id, 
            "user_id": user["user_id"],
            "status": {"$ne": FollowUpStatus.CANCELED.value}
        },
        {"_id": 0}
    ).sort("scheduled_for", -1).to_list(100)
    
    return [FollowUpResponse(**fu) for fu in follow_ups]

# ============ AI FOLLOW-UP ROUTES ============

@api_router.post("/ai/suggest", response_model=AIFollowUpResponse)
async def suggest_followup(request: AIFollowUpRequest, user: dict = Depends(get_current_user)):
    """Generate AI follow-up suggestion using OpenAI GPT-5.2"""
    lead = await db.leads.find_one(
        {"lead_id": request.lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Calculate days since last contact
    last_contacted = lead.get("last_contacted")
    if last_contacted:
        try:
            # Handle various date formats
            if "T" in last_contacted:
                last_date = datetime.fromisoformat(last_contacted.replace("Z", "+00:00"))
            else:
                # Date only format like "2026-01-16"
                last_date = datetime.strptime(last_contacted, "%Y-%m-%d")
            
            # Make timezone-aware if needed
            if last_date.tzinfo is None:
                last_date = last_date.replace(tzinfo=timezone.utc)
            
            days_since = (datetime.now(timezone.utc) - last_date).days
        except Exception:
            days_since = None
    else:
        days_since = None
    
    # Build context for AI
    lead_name = f"{lead['first_name']} {lead['last_name']}"
    status = lead.get("status", "Unknown")
    notes = lead.get("notes", "No notes")
    agent_name = user.get("name", "Agent")
    
    # Determine tone type for prompt
    if request.tone == "email":
        tone_desc = "email"
        tone_instructions = "Write a professional, complete email message with a subject-ready body. Can be 2-4 paragraphs."
    elif request.tone == "sms":
        tone_desc = "text message (SMS)"
        tone_instructions = "Write a short, casual text message. Keep it under 300 characters. Be friendly and direct."
    else:  # phone
        tone_desc = "phone call script"
        tone_instructions = """Generate a CONFIDENT, CONVERSION-FOCUSED phone script. NOT passive. NOT apologetic. NOT generic.

REQUIRED 7 SECTIONS:

1. OPENING: Confident, assumes relationship
"Hey [First Name], it's [Agent] — wanted to quickly follow up on our conversation about [topic from notes]."

2. CONTEXT: Reference specific details
"Last time we spoke, you mentioned [specific detail]. Just wanted to see where things stand."

3. ENGAGEMENT QUESTION: Direct, NOT "just checking in"
"Where are you at with that right now?"

4. VALUE REINFORCEMENT: Create natural urgency
"Most people in your position want to move forward while [timing/availability/rates]. I want to make sure you're in a good position."

5. NEXT STEP ASK: Assumptive close
"Does it make sense to get this scheduled while we're on the phone?" OR "Are you free today or tomorrow to finalize?"

6. OBJECTION HANDLING: 3 quick confident responses
• If "I'm busy": "No problem — what's a better time later today or tomorrow?"
• If "Still thinking": "Totally fair — what's the main thing you're weighing right now?"
• If "Need to consult someone": "Got it — when should we reconnect after that?"

7. VOICEMAIL: Short and direct
"Hey [Name], it's [Agent]. Quick follow-up on [topic]. Call me back when you get a chance — or I'll try you again soon."

TONE: Be confident, direct, warm but efficient. Assume interest. Move toward scheduling. NEVER say "just checking in", over-apologize, or sound uncertain. Sound like a TOP 10% sales professional.

Format with clear section headers."""
    
    # Import and use OpenAI via emergentintegrations
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    system_message = f"""You are an AI assistant for real estate agents. Your job is to help them write follow-up messages to their leads.

The agent's name is: {agent_name}

Guidelines:
- Use a friendly, professional real estate tone
- Messages should feel human, not salesy
- Keep messages concise but warm
- Reference specific context when available
- Types of follow-ups: Light check-in, Timing-based follow-up, Value-add message
- Sign the message with the agent's actual name ({agent_name}), NOT "[Your Name]"
- Do NOT include placeholders like [Your Phone] or [Your Brokerage] - just end with the agent's name

Message type specific instructions:
{tone_instructions}

You will respond in JSON format with two fields:
- "reason": A brief explanation of WHY this is a good time to follow up (1-2 sentences)
- "message": The actual follow-up message to send (signed with {agent_name})

Do NOT include any markdown formatting or code blocks in your response. Just return valid JSON."""

    prompt = f"""Generate a follow-up {tone_desc} for this real estate lead:

Agent Name: {agent_name}
Lead Name: {lead_name}
Lead Type: {lead.get('lead_type', 'Unknown')}
Status: {status}
Price Range: {lead.get('price_range', 'Not specified')}
Timeline: {lead.get('timeline', 'Not specified')}
Temperature: {lead.get('lead_temperature', 'Unknown')}
Motivation: {lead.get('motivation', 'Not specified')}
Last Interaction: {lead.get('last_interaction', 'None recorded')}
Days Since Last Contact: {days_since if days_since else 'Never contacted'}
Notes: {notes}

Create a personalized, human-sounding follow-up message that leverages the lead's type, price range, timeline, and motivation to be highly relevant. Sign it with "{agent_name}" (not placeholders).
Return ONLY valid JSON in this format:
{{"reason": "Brief explanation of why to follow up now", "message": "The actual follow-up message signed with {agent_name}"}}"""

    chat = LlmChat(
        api_key=api_key,
        session_id=f"followup_{lead['lead_id']}_{uuid.uuid4().hex[:8]}",
        system_message=system_message
    ).with_model("openai", "gpt-5.2")
    
    try:
        response = await chat.send_message(UserMessage(text=prompt))
        
        # Parse JSON response
        import json
        # Clean response if needed
        response_text = response.strip()
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
        response_text = response_text.strip()
        
        result = json.loads(response_text)
        
        # Store suggestion in history
        await db.ai_suggestions.insert_one({
            "suggestion_id": f"sug_{uuid.uuid4().hex[:12]}",
            "lead_id": request.lead_id,
            "user_id": user["user_id"],
            "reason": result.get("reason", ""),
            "message": result.get("message", ""),
            "tone": request.tone,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        
        return AIFollowUpResponse(
            reason=result.get("reason", "Time for a check-in"),
            message=result.get("message", ""),
            tone=request.tone
        )
    except Exception as e:
        logger.error(f"AI suggestion error: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate suggestion")

@api_router.get("/ai/history/{lead_id}")
async def get_suggestion_history(lead_id: str, user: dict = Depends(get_current_user)):
    """Get AI suggestion history for a lead"""
    suggestions = await db.ai_suggestions.find(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(20)
    return suggestions


class GenerateFollowUpsRequest(BaseModel):
    lead_id: str


@api_router.post("/ai/generate-followups")
async def generate_followups(request: GenerateFollowUpsRequest, user: dict = Depends(get_current_user)):
    """Generate 3 AI-powered follow-up text messages using different angles:
    1. Opportunity (new homes / options)
    2. Insight (market trends / timing)
    3. Soft CTA (offer help / next step)
    """
    lead = await db.leads.find_one(
        {"lead_id": request.lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import json as _json

    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")

    # Build lead context from structured fields
    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    first_name = lead.get("first_name", "there")
    lead_type = lead.get("lead_type", "Unknown")
    price_range = lead.get("price_range", "Not specified")
    timeline = lead.get("timeline", "Not specified")
    motivation = lead.get("motivation", "")
    last_interaction = lead.get("last_interaction", "")
    lead_temperature = lead.get("lead_temperature", "Unknown")
    notes = lead.get("notes", "")
    situation = lead.get("situation", "Unknown")
    last_contacted = lead.get("last_contacted")
    agent_name = user.get("name", "Agent").split()[0] if user.get("name") else "Agent"

    # Compute days since last contact
    days_since = "unknown"
    if last_contacted:
        try:
            if "T" in last_contacted:
                last_date = datetime.fromisoformat(last_contacted.replace("Z", "+00:00"))
            else:
                last_date = datetime.strptime(last_contacted, "%Y-%m-%d")
            if last_date.tzinfo is None:
                last_date = last_date.replace(tzinfo=timezone.utc)
            days_since = (datetime.now(timezone.utc) - last_date).days
        except Exception:
            pass

    system_message = f"""You write real estate follow-up TEXT MESSAGES that sound like a real human typed them on their phone. Each message you write must feel like it was individually crafted — never templated.

IDENTITY: You are {agent_name}, a sharp real estate agent.

ABSOLUTE BANS — never use these patterns in ANY message:
- "just checking in" / "just wanted to reach out" / "just following up"
- "I've got some updates" / "I wanted to share something"
- "hope you're doing well" / "hope all is well"
- "I was thinking about you" / "you came to mind"
- Starting two messages the same way
- Any filler that doesn't add value

STYLE RULES:
- 1-2 sentences MAX. Shorter is better. Think real text message, not email.
- MUST reference something specific from the lead's notes or preferences when available (e.g., "4 bedrooms", "big backyard", "downtown", price range). This is NON-NEGOTIABLE.
- Do NOT invent fake addresses or fake listings. You CAN reference general activity ("a couple of places in your range just hit the market").
- End every message with a low-friction question or CTA that's easy to reply to.
- Only sign with "- {agent_name}" if it feels natural. Skip it if the message is ultra-casual.

THE 3 OPTIONS MUST EACH USE A COMPLETELY DIFFERENT STYLE:

Option 1 — DIRECT & OPPORTUNITY-FOCUSED:
Jump straight into something relevant. Lead with a specific opportunity or update.
Example style: "Hey {{first_name}} — a couple 4-bedroom homes with bigger yards just popped up in your range. Want me to send the best ones?"

Option 2 — INSIGHT & MARKET-DRIVEN:
Share a market observation or timing insight that creates urgency without being pushy.
Example style: "Quick heads up — the good homes under $500k aren't lasting long right now. Want to get ahead of it?"

Option 3 — CASUAL & CONVERSATIONAL:
Ask a question, reference their situation, or re-open the conversation naturally.
Example style: "Are you still looking for something with a big backyard, or has that changed at all?"

CRITICAL: Each option must start with a COMPLETELY DIFFERENT sentence structure. If option 1 starts with "Hey {{first_name}}", option 2 must NOT. Vary openings: questions, statements, "Quick heads up", direct address, no greeting at all, etc.

Return ONLY valid JSON: {{"option_1": "text", "option_2": "text", "option_3": "text"}}
No markdown. No code fences. No explanation. Just the JSON."""

    prompt = f"""Write 3 follow-up texts for this lead. Each must feel like a DIFFERENT person wrote it.

Lead: {first_name} {lead.get('last_name', '')}
Type: {lead_type}
Price Range: {price_range}
Timeline: {timeline}
Temperature: {lead_temperature}
Days Since Last Contact: {days_since}
Motivation: {motivation if motivation else 'Not provided'}
Last Interaction: {last_interaction if last_interaction else 'Not recorded'}
Notes: {notes if notes else 'No notes'}
Situation: {situation}

IMPORTANT: If notes or motivation mention specific preferences (bedrooms, yard, area, budget, etc.), you MUST weave them into at least 2 of the 3 messages. Generic messages are unacceptable when specific data is available.

Return the JSON now."""

    chat = LlmChat(
        api_key=api_key,
        session_id=f"gen3_{lead['lead_id']}_{uuid.uuid4().hex[:8]}",
        system_message=system_message
    ).with_model("openai", "gpt-5.2")

    try:
        response = await chat.send_message(UserMessage(text=prompt))
        response_text = response.strip()
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
        response_text = response_text.strip()

        result = _json.loads(response_text)

        options = [
            {"angle": "Opportunity", "message": result.get("option_1", "")},
            {"angle": "Insight", "message": result.get("option_2", "")},
            {"angle": "Soft CTA", "message": result.get("option_3", "")},
        ]

        # Store in suggestion history
        await db.ai_suggestions.insert_one({
            "suggestion_id": f"sug_{uuid.uuid4().hex[:12]}",
            "lead_id": request.lead_id,
            "user_id": user["user_id"],
            "tone": "text",
            "type": "generate-followups",
            "options": options,
            "created_at": datetime.now(timezone.utc).isoformat()
        })

        return {"options": options, "lead_name": lead_name}

    except Exception as e:
        logger.error(f"Generate follow-ups error: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate follow-up messages")

class FollowUpDateRequest(BaseModel):
    status: str = "New"
    situation: Optional[str] = None
    notes: Optional[str] = None
    last_contacted: Optional[str] = None
    lead_temperature: Optional[str] = None
    timeline: Optional[str] = None
    last_interaction: Optional[str] = None

@api_router.post("/ai/recommend-followup-date")
async def recommend_followup_date(request: FollowUpDateRequest, user: dict = Depends(get_current_user)):
    """Smart follow-up date recommendation based on temperature, urgency, and intent signals."""

    # Calculate days since last contact
    dslc = None
    if request.last_contacted:
        try:
            lc = request.last_contacted
            if "T" in lc:
                last_date = datetime.fromisoformat(lc.replace("Z", "+00:00"))
            else:
                last_date = datetime.strptime(lc, "%Y-%m-%d")
            if last_date.tzinfo is None:
                last_date = last_date.replace(tzinfo=timezone.utc)
            dslc = (datetime.now(timezone.utc) - last_date).days
        except Exception:
            pass

    rec = calculate_suggested_followup_date(
        situation=request.situation,
        is_after_contact=dslc is not None and dslc >= 0,
        lead_temperature=request.lead_temperature,
        days_since_last_contact=dslc,
        last_interaction=request.last_interaction,
        timeline=request.timeline,
    )

    return {
        "success": True,
        "fallback": False,
        "days_until_follow_up": rec["days"],
        "recommended_date": rec["date"],
        "reason": rec["reason"],
        "urgency": rec["urgency"],
    }

# ============ EMAIL TEMPLATES ============

# Default templates that will be created for new users
DEFAULT_TEMPLATES = [
    {
        "name": "Initial Introduction",
        "category": "intro",
        "subject": "Great connecting with you, {{lead_name}}!",
        "body": """Hi {{lead_name}},

It was great connecting with you! I'm excited to help you find the perfect property.

Based on what you've shared, I'll start putting together some options that match your criteria. In the meantime, feel free to reach out if you have any questions or if there's anything specific you'd like me to look for.

Looking forward to working with you!

{{agent_name}}""",
        "tone": "email"
    },
    {
        "name": "Light Check-In",
        "category": "check-in",
        "subject": "Quick check-in",
        "body": """Hi {{lead_name}},

Just wanted to check in and see how things are going with your home search. Have your preferences changed at all, or is there anything new I should know about?

I'm here whenever you're ready to take the next step.

{{agent_name}}""",
        "tone": "email"
    },
    {
        "name": "Market Update",
        "category": "market-update",
        "subject": "Market update you might find interesting",
        "body": """Hi {{lead_name}},

I wanted to share a quick market update that might be relevant to your search.

[Add specific market insight here - e.g., new inventory, price trends, interest rates]

If you'd like to discuss how this might affect your plans, I'm happy to chat.

{{agent_name}}""",
        "tone": "email"
    },
    {
        "name": "Price Reduction Alert",
        "category": "price-reduction",
        "subject": "Price drop on a property you might like",
        "body": """Hi {{lead_name}},

Good news! A property that matches your criteria just had a price reduction.

[Add property details here]

Would you like to schedule a viewing? Let me know and I'll set it up.

{{agent_name}}""",
        "tone": "email"
    },
    {
        "name": "Just Listed Nearby",
        "category": "just-listed",
        "subject": "New listing I thought you'd want to see",
        "body": """Hi {{lead_name}},

A new property just hit the market that I think you'll love!

[Add property details here]

These tend to move fast, so let me know if you'd like to see it before it's gone.

{{agent_name}}""",
        "tone": "email"
    },
    {
        "name": "Quick SMS Check-In",
        "category": "check-in",
        "subject": "",
        "body": """Hey {{lead_name}}! Just checking in on your home search. Any updates on your end? Let me know if you need anything! - {{agent_name}}""",
        "tone": "sms"
    },
    {
        "name": "SMS New Listing",
        "category": "just-listed",
        "subject": "",
        "body": """Hi {{lead_name}}! Just saw a new listing that made me think of you. Want me to send details? - {{agent_name}}""",
        "tone": "sms"
    }
]

@api_router.get("/templates")
async def get_templates(category: Optional[str] = None, tone: Optional[str] = None, user: dict = Depends(get_current_user)):
    """Get all templates for user (includes defaults and custom)"""
    # Check if user has templates, if not, create defaults
    user_templates = await db.templates.count_documents({"user_id": user["user_id"]})
    
    if user_templates == 0:
        # Create default templates for this user
        for template in DEFAULT_TEMPLATES:
            await db.templates.insert_one({
                "template_id": f"tmpl_{uuid.uuid4().hex[:12]}",
                "user_id": user["user_id"],
                **template,
                "is_default": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
    
    # Build query
    query = {"user_id": user["user_id"]}
    if category:
        query["category"] = category
    if tone:
        query["tone"] = tone
    
    templates = await db.templates.find(query, {"_id": 0}).to_list(100)
    return templates

@api_router.post("/templates", response_model=TemplateResponse)
async def create_template(template: TemplateCreate, user: dict = Depends(get_current_user)):
    """Create a custom template"""
    template_id = f"tmpl_{uuid.uuid4().hex[:12]}"
    template_doc = {
        "template_id": template_id,
        "user_id": user["user_id"],
        **template.model_dump(),
        "is_default": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.templates.insert_one(template_doc)
    return TemplateResponse(**{k: v for k, v in template_doc.items() if k != "_id"})

@api_router.get("/templates/{template_id}", response_model=TemplateResponse)
async def get_template(template_id: str, user: dict = Depends(get_current_user)):
    """Get a specific template"""
    template = await db.templates.find_one(
        {"template_id": template_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return TemplateResponse(**template)

@api_router.put("/templates/{template_id}", response_model=TemplateResponse)
async def update_template(template_id: str, template_update: TemplateUpdate, user: dict = Depends(get_current_user)):
    """Update a template"""
    existing = await db.templates.find_one(
        {"template_id": template_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Template not found")
    
    update_data = {k: v for k, v in template_update.model_dump().items() if v is not None}
    if update_data:
        # Mark as no longer default if edited
        update_data["is_default"] = False
        await db.templates.update_one(
            {"template_id": template_id},
            {"$set": update_data}
        )
    
    updated = await db.templates.find_one({"template_id": template_id}, {"_id": 0})
    return TemplateResponse(**updated)

@api_router.delete("/templates/{template_id}")
async def delete_template(template_id: str, user: dict = Depends(get_current_user)):
    """Delete a template"""
    result = await db.templates.delete_one(
        {"template_id": template_id, "user_id": user["user_id"]}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Template not found")
    return {"message": "Template deleted"}

@api_router.post("/templates/{template_id}/apply")
async def apply_template(template_id: str, lead_id: str, user: dict = Depends(get_current_user)):
    """Apply a template to a lead, replacing variables"""
    template = await db.templates.find_one(
        {"template_id": template_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    lead = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Track template usage
    await db.template_usage.insert_one({
        "usage_id": f"usage_{uuid.uuid4().hex[:12]}",
        "template_id": template_id,
        "template_name": template["name"],
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "used_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Update template use count
    await db.templates.update_one(
        {"template_id": template_id},
        {"$inc": {"use_count": 1}}
    )
    
    # Replace variables
    lead_name = f"{lead['first_name']}"
    agent_name = user.get("name", "Agent")
    
    subject = template["subject"].replace("{{lead_name}}", lead_name).replace("{{agent_name}}", agent_name)
    body = template["body"].replace("{{lead_name}}", lead_name).replace("{{agent_name}}", agent_name)
    
    return {
        "subject": subject,
        "body": body,
        "tone": template["tone"],
        "template_name": template["name"]
    }

@api_router.get("/templates/analytics/summary")
async def get_template_analytics(user: dict = Depends(get_current_user)):
    """Get template usage analytics summary"""
    # Get all usage records for this user
    usage_records = await db.template_usage.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    # Get templates with use counts
    templates = await db.templates.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    # Calculate stats
    total_uses = len(usage_records)
    
    # Usage by template
    template_stats = {}
    for record in usage_records:
        tid = record["template_id"]
        if tid not in template_stats:
            template_stats[tid] = {
                "template_id": tid,
                "template_name": record.get("template_name", "Unknown"),
                "use_count": 0,
                "last_used": None
            }
        template_stats[tid]["use_count"] += 1
        template_stats[tid]["last_used"] = record["used_at"]
    
    # Sort by usage
    top_templates = sorted(template_stats.values(), key=lambda x: x["use_count"], reverse=True)[:5]
    
    # Usage over time (last 30 days)
    from datetime import timedelta
    today = datetime.now(timezone.utc).date()
    daily_usage = {}
    for i in range(30):
        day = (today - timedelta(days=i)).isoformat()
        daily_usage[day] = 0
    
    for record in usage_records:
        day = record["used_at"][:10]
        if day in daily_usage:
            daily_usage[day] += 1
    
    # Convert to sorted list
    usage_trend = [{"date": k, "count": v} for k, v in sorted(daily_usage.items())]
    
    # Category breakdown
    category_usage = {}
    for template in templates:
        cat = template.get("category", "custom")
        use_count = template.get("use_count", 0)
        if cat not in category_usage:
            category_usage[cat] = 0
        category_usage[cat] += use_count
    
    return {
        "total_uses": total_uses,
        "total_templates": len(templates),
        "top_templates": top_templates,
        "usage_trend": usage_trend,
        "category_breakdown": category_usage
    }

# ============ USER PROFILE & SIGNATURE ============

@api_router.get("/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    """Get user profile including signature"""
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user["name"],
        "picture": user.get("picture"),
        "signature": user.get("signature", ""),
        "gmail_connected": bool(user.get("gmail_tokens")),
        "phone_number": user.get("phone_number", ""),
        "sms_opt_in": user.get("sms_opt_in", False),
    }

@api_router.put("/profile/signature")
async def update_signature(data: SignatureUpdate, user: dict = Depends(get_current_user)):
    """Update user's email signature"""
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"signature": data.signature}}
    )
    return {"message": "Signature updated", "signature": data.signature}

# ============ GMAIL OAUTH ============

GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")

@api_router.get("/gmail/auth-url")
async def get_gmail_auth_url(request: Request, user: dict = Depends(get_current_user)):
    """Get Gmail OAuth authorization URL"""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=400, detail="Gmail integration not configured. Please add GOOGLE_CLIENT_ID to environment.")
    
    import urllib.parse
    import base64
    import json
    
    # Store user info in state for callback
    state = base64.urlsafe_b64encode(json.dumps({
        "user_id": user["user_id"],
        "email": user["email"]
    }).encode()).decode()
    
    # Build OAuth URL
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": f"{os.environ.get('REACT_APP_BACKEND_URL', 'http://localhost:8001')}/api/gmail/callback",
        "response_type": "code",
        "scope": "https://www.googleapis.com/auth/gmail.send",
        "access_type": "offline",
        "prompt": "consent",
        "state": state
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    return {"auth_url": auth_url}

@api_router.get("/gmail/callback")
async def gmail_callback(code: str, state: str):
    """Handle Gmail OAuth callback"""
    import base64
    import json
    
    try:
        # Decode state to get user info
        user_data = json.loads(base64.urlsafe_b64decode(state))
        user_id = user_data["user_id"]
        
        # Exchange code for tokens
        async with httpx.AsyncClient() as client:
            token_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": code,
                    "redirect_uri": f"{os.environ.get('REACT_APP_BACKEND_URL', 'http://localhost:8001')}/api/gmail/callback",
                    "grant_type": "authorization_code"
                }
            )
        
        if token_response.status_code != 200:
            logger.error(f"Gmail token exchange failed: {token_response.text}")
            return {"error": "Failed to authorize Gmail"}
        
        tokens = token_response.json()
        
        # Store tokens in database
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "gmail_tokens": {
                    "access_token": tokens.get("access_token"),
                    "refresh_token": tokens.get("refresh_token"),
                    "token_expiry": (datetime.now(timezone.utc) + timedelta(seconds=tokens.get("expires_in", 3600))).isoformat()
                },
                "gmail_authorized_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        # Redirect to frontend settings page
        frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
        from fastapi.responses import RedirectResponse
        return RedirectResponse(url=f"{frontend_url}/app/dashboard?gmail=connected")
        
    except Exception as e:
        logger.error(f"Gmail callback error: {e}")
        frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
        from fastapi.responses import RedirectResponse
        return RedirectResponse(url=f"{frontend_url}/app/dashboard?gmail=error")

@api_router.delete("/gmail/disconnect")
async def disconnect_gmail(user: dict = Depends(get_current_user)):
    """Disconnect Gmail integration"""
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$unset": {"gmail_tokens": "", "gmail_authorized_at": ""}}
    )
    return {"message": "Gmail disconnected"}

@api_router.post("/gmail/send")
async def send_gmail(request: SendEmailRequest, user: dict = Depends(get_current_user)):
    """Send email via Gmail API"""
    # Get fresh user data with gmail tokens
    user_doc = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    if not user_doc or not user_doc.get("gmail_tokens"):
        raise HTTPException(status_code=400, detail="Gmail not connected. Please authorize Gmail first.")
    
    gmail_tokens = user_doc["gmail_tokens"]
    access_token = gmail_tokens["access_token"]
    
    # Check if token needs refresh
    token_expiry = gmail_tokens.get("token_expiry")
    if token_expiry:
        expiry_dt = datetime.fromisoformat(token_expiry.replace("Z", "+00:00"))
        if expiry_dt.tzinfo is None:
            expiry_dt = expiry_dt.replace(tzinfo=timezone.utc)
        
        if expiry_dt < datetime.now(timezone.utc):
            # Refresh token
            refresh_token = gmail_tokens.get("refresh_token")
            if not refresh_token:
                raise HTTPException(status_code=401, detail="Gmail session expired. Please re-authorize.")
            
            async with httpx.AsyncClient() as client:
                refresh_response = await client.post(
                    "https://oauth2.googleapis.com/token",
                    data={
                        "client_id": GOOGLE_CLIENT_ID,
                        "client_secret": GOOGLE_CLIENT_SECRET,
                        "refresh_token": refresh_token,
                        "grant_type": "refresh_token"
                    }
                )
            
            if refresh_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Failed to refresh Gmail token. Please re-authorize.")
            
            new_tokens = refresh_response.json()
            access_token = new_tokens["access_token"]
            
            # Update stored tokens
            await db.users.update_one(
                {"user_id": user["user_id"]},
                {"$set": {
                    "gmail_tokens.access_token": access_token,
                    "gmail_tokens.token_expiry": (datetime.now(timezone.utc) + timedelta(seconds=new_tokens.get("expires_in", 3600))).isoformat()
                }}
            )
    
    # Build email with signature
    import base64
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    
    signature = user_doc.get("signature", "")
    body_with_signature = request.body
    if signature:
        body_with_signature = f"{request.body}<br><br>{signature}"
    
    # Create MIME message
    message = MIMEMultipart("alternative")
    message["Subject"] = request.subject
    message["From"] = user_doc["email"]
    message["To"] = request.to_email
    
    # Add HTML content
    html_part = MIMEText(body_with_signature, "html")
    message.attach(html_part)
    
    # Encode to base64url
    raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()
    
    # Send via Gmail API
    async with httpx.AsyncClient() as client:
        send_response = await client.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json"
            },
            json={"raw": raw_message}
        )
    
    if send_response.status_code != 200:
        logger.error(f"Gmail send failed: {send_response.text}")
        raise HTTPException(status_code=500, detail="Failed to send email via Gmail")
    
    send_result = send_response.json()
    
    # If BCC self, send a copy
    if request.bcc_self:
        bcc_message = MIMEMultipart("alternative")
        bcc_message["Subject"] = f"[BCC] {request.subject}"
        bcc_message["From"] = user_doc["email"]
        bcc_message["To"] = user_doc["email"]
        bcc_html = MIMEText(f"<p><em>BCC copy of email sent to {request.to_email}</em></p><hr>{body_with_signature}", "html")
        bcc_message.attach(bcc_html)
        
        raw_bcc = base64.urlsafe_b64encode(bcc_message.as_bytes()).decode()
        
        await client.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json"
            },
            json={"raw": raw_bcc}
        )
    
    # Log email sent
    await db.sent_emails.insert_one({
        "email_id": f"email_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "lead_id": request.lead_id,
        "to_email": request.to_email,
        "subject": request.subject,
        "gmail_message_id": send_result.get("id"),
        "sent_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {
        "success": True,
        "message_id": send_result.get("id"),
        "message": "Email sent successfully"
    }

# ============ HEALTH CHECK ============

@api_router.get("/")
async def root():
    return {"message": "NudgeLead API", "status": "healthy"}

@api_router.get("/health")
async def health():
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": "PRODUCTION"
    }


# ============ DAILY EMAIL SUMMARY ROUTES ============

async def generate_ai_message_for_lead(lead: dict, user_name: str) -> str:
    """Generate a quick AI suggestion for the lead"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        return "Check in with them about their real estate needs."
    
    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    notes = lead.get('notes', 'No notes')
    situation = lead.get('situation', 'Unknown')
    
    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"email_summary_{uuid.uuid4().hex[:8]}",
            system_message="You are a helpful assistant. Generate a very brief, one-sentence follow-up suggestion for a real estate agent. Keep it under 100 characters."
        ).with_model("openai", "gpt-4o-mini")
        
        prompt = f"Lead: {lead_name}, Situation: {situation}, Notes: {notes}. Suggest a brief follow-up message topic."
        response = await chat.send_message(UserMessage(text=prompt))
        return response.strip()[:150]
    except Exception as e:
        logger.error(f"AI message generation error: {e}")
        return "Check in about their real estate search progress."

def generate_email_html(user_name: str, leads: List[dict], suggested_messages: List[str], overdue_count: int = 0, sent_this_week: int = 0) -> str:
    """Generate Momentum Mode HTML email content for daily summary"""
    due_count = len(leads)
    total_followups = due_count + overdue_count
    estimated_minutes = max(1, round(total_followups * 90 / 60)) if total_followups > 0 else 0
    plural = "s" if due_count != 1 else ""
    first_name = user_name.split()[0] if user_name else "there"
    
    # Generate lead cards HTML
    leads_html = ""
    for i, lead in enumerate(leads):
        lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip() or "Unknown Lead"
        situation = lead.get('situation', 'Unknown')
        lead_source = lead.get('lead_source', '')
        email = lead.get('email', '')
        phone = lead.get('phone', '')
        
        # Build context string
        context_parts = []
        if situation and situation != 'Unknown':
            context_parts.append(situation)
        if lead_source:
            context_parts.append(f"via {lead_source}")
        lead_context = " | ".join(context_parts) if context_parts else "No additional context"
        
        message = suggested_messages[i] if i < len(suggested_messages) else "Follow up on their interest."
        lead_id = lead.get("lead_id", "")
        
        # Build action buttons based on available contact info
        action_buttons = ""
        if email:
            # Create mailto link with subject and body
            subject = f"Following up"
            mailto_link = f"mailto:{email}?subject={subject}&body={message}"
            action_buttons += f"""
                                                <td style="padding-right: 8px;">
                                                    <a href="{mailto_link}" style="display: inline-block; background-color: #0F4C3A; color: #FFFFFF; padding: 10px 16px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 600;">Open in Email</a>
                                                </td>
            """
        if phone:
            # Create sms link
            clean_phone = ''.join(c for c in phone if c.isdigit() or c == '+')
            sms_link = f"sms:{clean_phone}?&body={message}"
            action_buttons += f"""
                                                <td>
                                                    <a href="{sms_link}" style="display: inline-block; background-color: #0F4C3A; color: #FFFFFF; padding: 10px 16px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 600;">Open in Text</a>
                                                </td>
            """
        
        if not action_buttons:
            action_buttons = f"""
                                                <td>
                                                    <a href="https://nudgelead.com/app/dashboard?lead={lead_id}" style="display: inline-block; background-color: #0F4C3A; color: #FFFFFF; padding: 10px 16px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 600;">View in Dashboard</a>
                                                </td>
            """
        
        leads_html += f"""
                        <!-- Lead Card -->
                        <tr>
                            <td style="padding: 0 32px 16px 32px;">
                                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FFFFFF; border-radius: 8px; border: 1px solid #E5E7EB; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                                    <tr>
                                        <td style="padding: 20px;">
                                            <!-- Lead Name -->
                                            <div style="font-weight: 600; color: #111827; font-size: 17px; margin-bottom: 4px;">{lead_name}</div>
                                            <div style="color: #6B7280; font-size: 13px; margin-bottom: 16px;">{lead_context}</div>
                                            
                                            <!-- Quick Context -->
                                            <div style="background-color: #F9FAFB; border-radius: 6px; padding: 12px; margin-bottom: 16px;">
                                                <div style="color: #374151; font-size: 13px; line-height: 1.5; font-style: italic;">"{message}"</div>
                                            </div>
                                            
                                            <!-- Action Buttons -->
                                            <table cellpadding="0" cellspacing="0">
                                                <tr>
                                                    {action_buttons}
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
        """
    
    html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Today's Momentum Session</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #F3F4F6; -webkit-font-smoothing: antialiased;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F3F4F6; padding: 40px 16px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%; background-color: #FAFAFA;">
                    
                    <!-- Minimal Header -->
                    <tr>
                        <td style="padding: 32px 32px 24px 32px; text-align: center;">
                            <img src="https://customer-assets.emergentagent.com/job_realestate-ai-153/artifacts/s72b3dht_Photoroom_20260203_172516.png" alt="NudgeLead" style="height: 40px; width: auto;">
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 32px;">
                            <div style="height: 2px; background-color: #0F4C3A;"></div>
                        </td>
                    </tr>
                    
                    <!-- Momentum Session Header -->
                    <tr>
                        <td style="padding: 32px 32px 8px 32px;">
                            <div style="display: inline-block; background-color: #FEF3C7; color: #92400E; font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 4px; margin-bottom: 12px;">🎯 TODAY'S MOMENTUM SESSION</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 32px 8px 32px;">
                            <div style="color: #111827; font-size: 28px; font-weight: 700; line-height: 1.3;">{total_followups} Follow-Up{plural}</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="color: #6B7280; font-size: 16px; line-height: 1.5;">Estimated time: <strong>{estimated_minutes} minute{'s' if estimated_minutes != 1 else ''}</strong></div>
                        </td>
                    </tr>
                    
                    <!-- Start Session CTA -->
                    <tr>
                        <td style="padding: 0 32px 32px 32px;">
                            <a href="https://nudgelead.com/app/dashboard?momentum=start" style="display: block; background-color: #0F4C3A; color: #FFFFFF; padding: 16px 24px; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: 600; text-align: center;">Start Session →</a>
                        </td>
                    </tr>
                    
                    <!-- Divider -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="height: 1px; background-color: #E5E7EB;"></div>
                        </td>
                    </tr>
                    
                    <!-- Lead Cards -->
                    {leads_html}
                    
                    <!-- Footer -->
                    <tr>
                        <td style="padding: 16px 32px;">
                            <div style="height: 1px; background-color: #E5E7EB;"></div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px 32px; text-align: center;">
                            <div style="color: #374151; font-size: 14px; margin-bottom: 4px;">Stay consistent. Build momentum.</div>
                            <div style="color: #6B7280; font-size: 14px;">— NudgeLead</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 32px 32px 32px; text-align: center;">
                            <div style="color: #9CA3AF; font-size: 12px; line-height: 1.5;">You're receiving this because you have follow-ups scheduled.</div>
                        </td>
                    </tr>
                    
                </table>
            </td>
        </tr>
    </table>
</body>
</html>"""
    return html

def generate_email_html_with_app_links(user_name: str, leads: List[dict], drafts: List[dict], overdue_count: int = 0, sent_this_week: int = 0) -> str:
    """Generate HTML email — action-driven, personal, urgency-focused."""
    due_count = len(leads)
    total_followups = due_count + overdue_count
    estimated_minutes = max(1, round(total_followups * 90 / 60)) if total_followups > 0 else 0
    first_name = user_name.split()[0] if user_name else "there"

    # Headline copy
    if total_followups == 1:
        headline = "1 Follow-Up That Could Save a Deal"
    else:
        headline = f"{total_followups} Follow-Ups That Could Save Deals"

    subtext = "These take less than 3 minutes each — but waiting could cost you the deal."
    cta_label = f"Start {estimated_minutes}-Minute Session" if estimated_minutes <= 5 else "Start Session"

    # Build lead cards
    leads_html = ""
    for i, lead in enumerate(leads):
        lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip() or "Unknown Lead"
        situation = lead.get('situation', '')
        lead_source = lead.get('lead_source', '')
        lead_id = lead.get("lead_id", "")

        draft = drafts[i] if i < len(drafts) else {}
        reason = draft.get("ai_reason", "Follow up on their interest.")

        # Build a short suggested message from the AI email draft
        ai_email = draft.get("ai_message_email", "")
        # Take the first meaningful sentence of the AI draft as the suggested message
        suggested_msg = ""
        if ai_email:
            lines = [l.strip() for l in ai_email.split("\n") if l.strip() and not l.strip().startswith("Subject")]
            # Skip greeting line, take the first content line
            for line in lines:
                if len(line) > 30 and not line.lower().startswith(("hi ", "hey ", "hello ", "dear ")):
                    suggested_msg = line[:180]
                    break
            if not suggested_msg and len(lines) > 1:
                suggested_msg = lines[1][:180] if len(lines[1]) > 20 else lines[0][:180]

        context_parts = []
        if situation and situation != 'Unknown':
            context_parts.append(situation)
        if lead_source:
            context_parts.append(f"via {lead_source}")
        lead_context = " · ".join(context_parts) if context_parts else ""

        # Action link
        app_link = f"https://nudgelead.com/app/follow-up?leadId={lead_id}&type=email"

        leads_html += f"""
                        <tr>
                            <td style="padding: 0 32px 16px 32px;">
                                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FFFFFF; border-radius: 10px; border: 1px solid #E5E7EB;">
                                    <tr>
                                        <td style="padding: 20px;">
                                            <div style="font-weight: 700; color: #111827; font-size: 17px; margin-bottom: 2px;">{lead_name}</div>
                                            {"<div style='color: #6B7280; font-size: 13px; margin-bottom: 14px;'>" + lead_context + "</div>" if lead_context else "<div style='margin-bottom: 14px;'></div>"}

                                            <div style="background-color: #F0FDF4; border-left: 3px solid #1f7a63; border-radius: 0 6px 6px 0; padding: 12px 14px; margin-bottom: 16px;">
                                                <div style="color: #6B7280; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; margin-bottom: 4px;">Suggested message</div>
                                                <div style="color: #374151; font-size: 14px; line-height: 1.5; font-style: italic;">"{suggested_msg or reason}"</div>
                                            </div>

                                            <div style="background-color: #FFF7ED; border-radius: 6px; padding: 10px 12px; margin-bottom: 16px;">
                                                <div style="color: #9A3412; font-size: 13px; line-height: 1.4;">{reason}</div>
                                            </div>

                                            <a href="{app_link}" style="display: inline-block; background-color: #1f7a63; color: #FFFFFF; padding: 10px 20px; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">Send Follow-Up</a>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
        """

    # Urgency block
    urgency_html = ""
    if overdue_count > 0:
        urgency_html = f"""
                    <tr>
                        <td style="padding: 0 32px 20px 32px;">
                            <div style="background-color: #FEF2F2; border-radius: 10px; padding: 18px; border-left: 4px solid #EF4444;">
                                <div style="color: #991B1B; font-size: 15px; font-weight: 600; margin-bottom: 4px;">These leads are going cold</div>
                                <div style="color: #7F1D1D; font-size: 14px; line-height: 1.5;">If you don't follow up today, {overdue_count} lead{"s" if overdue_count != 1 else ""} will likely move on. A 3-minute message now could save the deal.</div>
                            </div>
                        </td>
                    </tr>
        """

    html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Your Follow-Ups Today</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F5F5F4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F5F5F4; padding: 32px 0;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px;">

                    <!-- Greeting -->
                    <tr>
                        <td style="padding: 0 32px 6px 32px;">
                            <div style="color: #6B7280; font-size: 14px;">Hey {first_name},</div>
                        </td>
                    </tr>

                    <!-- Hero Card -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0F4C3A; border-radius: 14px;">
                                <tr>
                                    <td style="padding: 28px;">
                                        <div style="color: #FFFFFF; font-size: 26px; font-weight: 700; line-height: 1.2; margin-bottom: 8px;">{headline}</div>
                                        <div style="color: #94A3B8; font-size: 14px; line-height: 1.5; margin-bottom: 20px;">{subtext}</div>
                                        <a href="https://nudgelead.com/app/dashboard?momentum=start" style="display: inline-block; background-color: #FFFFFF; color: #0F4C3A; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-size: 15px; font-weight: 700;">{cta_label} &rarr;</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {urgency_html}

                    <!-- Section Header -->
                    <tr>
                        <td style="padding: 0 32px 14px 32px;">
                            <div style="font-size: 13px; font-weight: 700; color: #6B7280; text-transform: uppercase; letter-spacing: 0.08em;">Your leads today ({due_count})</div>
                        </td>
                    </tr>

                    {leads_html}

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 28px 32px;">
                            <div style="text-align: center; color: #9CA3AF; font-size: 12px; line-height: 1.6;">
                                <p style="margin: 0 0 6px 0;">NudgeLead — your AI follow-up assistant</p>
                                <p style="margin: 0;">You're receiving this because you have follow-ups due.</p>
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>"""
    return html

def generate_email_text_with_app_links(user_name: str, leads: List[dict], drafts: List[dict], overdue_count: int = 0, sent_this_week: int = 0) -> str:
    """Generate plain text email — action-driven, personal, urgency-focused."""
    due_count = len(leads)
    total_followups = due_count + overdue_count
    estimated_minutes = max(1, round(total_followups * 90 / 60)) if total_followups > 0 else 0
    first_name = user_name.split()[0] if user_name else "there"

    if total_followups == 1:
        headline = "1 Follow-Up That Could Save a Deal"
    else:
        headline = f"{total_followups} Follow-Ups That Could Save Deals"

    leads_text = ""
    for i, lead in enumerate(leads):
        lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
        lead_id = lead.get("lead_id", "")
        draft = drafts[i] if i < len(drafts) else {}
        reason = draft.get("ai_reason", "Follow up on their interest.")
        ai_email = draft.get("ai_message_email", "")

        suggested_msg = ""
        if ai_email:
            lines = [l.strip() for l in ai_email.split("\n") if l.strip() and not l.strip().startswith("Subject")]
            for line in lines:
                if len(line) > 30 and not line.lower().startswith(("hi ", "hey ", "hello ", "dear ")):
                    suggested_msg = line[:180]
                    break
            if not suggested_msg and len(lines) > 1:
                suggested_msg = lines[1][:180] if len(lines[1]) > 20 else lines[0][:180]

        leads_text += f"""---
{lead_name}
Why now: {reason}
Suggested message: "{suggested_msg or reason}"
Send Follow-Up: https://nudgelead.com/app/follow-up?leadId={lead_id}&type=email

"""

    urgency = ""
    if overdue_count > 0:
        urgency = f"WARNING: {overdue_count} lead{'s are' if overdue_count != 1 else ' is'} going cold. Follow up today or risk losing the deal.\n\n"

    text = f"""Hey {first_name},

{headline}
These take less than 3 minutes each — but waiting could cost you the deal.

Start Session: https://nudgelead.com/app/dashboard?momentum=start

{urgency}---
YOUR LEADS TODAY ({due_count})

{leads_text}---

NudgeLead — your AI follow-up assistant
You're receiving this because you have follow-ups due.
"""
    return text

def generate_email_text(user_name: str, leads: List[dict], suggested_messages: List[str], overdue_count: int = 0, sent_this_week: int = 0) -> str:
    """Generate Momentum Mode plain text email content for daily summary"""
    due_count = len(leads)
    total_followups = due_count + overdue_count
    estimated_minutes = max(1, round(total_followups * 90 / 60)) if total_followups > 0 else 0
    plural = "s" if total_followups != 1 else ""
    first_name = user_name.split()[0] if user_name else "there"
    
    leads_text = ""
    for i, lead in enumerate(leads):
        lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
        message = suggested_messages[i] if i < len(suggested_messages) else "Follow up on their interest."
        leads_text += f"---\n{lead_name}\nSuggested: \"{message}\"\n\n"
    
    text = f"""🎯 TODAY'S MOMENTUM SESSION

{total_followups} Follow-Up{plural} • ~{estimated_minutes} minute{'s' if estimated_minutes != 1 else ''}

Start Session: https://nudgelead.com/app/dashboard?momentum=start

---

{leads_text}
---

Stay consistent. Build momentum.
— NudgeLead

You're receiving this because you have follow-ups scheduled.
"""
    return text

# ============ INTERNAL EMAIL FUNCTIONS (NOT EXPOSED AS ENDPOINTS) ============

async def _send_daily_summary_to_user(user_id: str) -> dict:
    """Internal function to send daily follow-up summary email to a specific user"""
    # Get user
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        return {"status": "skipped", "reason": "User not found"}
    
    # Get today's leads (due today)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    leads = await db.leads.find({
        "user_id": user_id,
        "follow_up_date": today
    }, {"_id": 0}).to_list(100)
    
    if not leads:
        return {"status": "skipped", "reason": "No leads due today"}
    
    # Get overdue count (follow_up_date before today)
    overdue_count = await db.leads.count_documents({
        "user_id": user_id,
        "follow_up_date": {"$lt": today}
    })
    
    # Get sent this week count (emails sent in last 7 days)
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    sent_this_week = await db.email_logs.count_documents({
        "user_id": user_id,
        "status": "sent",
        "sent_at": {"$gte": week_ago}
    })
    
    # Get FIS score for the user
    fis_data = await update_user_fis(user_id)
    fis_score = fis_data.get("score", 0)
    
    # Generate full AI drafts for each lead and store them
    user_name = user.get("name", "there")
    suggested_messages = []
    stored_drafts = []
    
    for lead in leads:
        # Generate full drafts (email, text, phone)
        ai_drafts = await generate_full_ai_drafts_for_lead(lead, user_name)
        suggested_messages.append(ai_drafts["reason"])  # Short reason for email display
        
        # Store the draft for the follow-up page
        draft = {
            "draft_id": f"draft_{uuid.uuid4().hex[:12]}",
            "lead_id": lead.get("lead_id"),
            "user_id": user_id,
            "ai_email_subject": ai_drafts.get("email_subject", "Quick follow-up"),
            "ai_message_email": ai_drafts["email_draft"],
            "ai_message_text": ai_drafts["text_draft"],
            "ai_message_phone": ai_drafts["phone_script"],
            "ai_reason": ai_drafts["reason"],
            "suggested_next_date": calculate_suggested_followup_date(
                lead.get("situation"),
                is_after_contact=True,
                lead_temperature=lead.get("lead_temperature"),
                days_since_last_contact=_enrich_lead_response(lead).get("days_since_last_contact"),
                last_interaction=lead.get("last_interaction"),
                timeline=lead.get("timeline"),
            )["date"],
            "fis_score": fis_score,
            "message_type_default": "email",
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=48)).isoformat()
        }
        await db.email_followup_drafts.insert_one(draft)
        stored_drafts.append(draft)
        
        logger.info(f"Stored follow-up draft {draft['draft_id']} for lead {lead.get('lead_id')}")
    
    # Calculate momentum session stats
    total_followups = len(leads) + overdue_count
    estimated_minutes = max(1, round(total_followups * 90 / 60)) if total_followups > 0 else 0
    
    # Generate Momentum Mode email content with app links
    # Build a personal, urgent subject line
    first_lead_name = f"{leads[0].get('first_name', '')} {leads[0].get('last_name', '')}".strip() if leads else ""
    lead_word = "Lead" if total_followups == 1 else "Leads"

    if total_followups == 1 and first_lead_name:
        email_subject = f"{first_lead_name} is about to go cold (3 min fix)"
    elif at_risk_count > 0 and first_lead_name:
        others = total_followups - 1
        if others > 0:
            email_subject = f"{first_lead_name} + {others} more waiting on you"
        else:
            email_subject = f"{first_lead_name} is slipping away — {estimated_minutes} min to save it"
    else:
        email_subject = f"{total_followups} {lead_word} Need You Today ({estimated_minutes} min)"
    html_content = generate_email_html_with_app_links(user_name, leads, stored_drafts, overdue_count, sent_this_week)
    text_content = generate_email_text_with_app_links(user_name, leads, stored_drafts, overdue_count, sent_this_week)
    
    # Send via Resend
    try:
        params = {
            "from": f"NudgeLead <{SENDER_EMAIL}>",
            "to": [user.get("email")],
            "subject": email_subject,
            "html": html_content,
            "text": text_content
        }
        
        email_result = await asyncio.to_thread(resend.Emails.send, params)
        
        # Log the email
        log_entry = {
            "log_id": f"log_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "user_email": user.get("email"),
            "email_type": "daily_summary",
            "recipient_email": user.get("email"),
            "subject": email_subject,
            "leads_count": len(leads),
            "resend_id": email_result.get("id") if isinstance(email_result, dict) else str(email_result),
            "status": "sent",
            "error_message": None,
            "sent_at": datetime.now(timezone.utc).isoformat()
        }
        await db.email_logs.insert_one(log_entry)
        
        logger.info(f"Executive Brief email sent to {user.get('email')} with {len(leads)} leads (overdue: {overdue_count}, sent this week: {sent_this_week})")
        
        return {
            "status": "sent",
            "email": user.get("email"),
            "leads_count": len(leads),
            "resend_id": email_result.get("id") if isinstance(email_result, dict) else str(email_result)
        }
        
    except Exception as e:
        # Log the failure
        log_entry = {
            "log_id": f"log_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "user_email": user.get("email"),
            "email_type": "daily_summary",
            "recipient_email": user.get("email"),
            "subject": email_subject,
            "leads_count": len(leads),
            "resend_id": None,
            "status": "failed",
            "error_message": str(e),
            "sent_at": datetime.now(timezone.utc).isoformat()
        }
        await db.email_logs.insert_one(log_entry)
        
        logger.error(f"Failed to send Executive Brief to {user.get('email')}: {e}")
        return {"status": "failed", "email": user.get("email"), "error": str(e)}

# ============ WELCOME EMAIL ============

def generate_welcome_email_html(first_name: str) -> str:
    """Generate welcome email HTML in the same style as daily momentum emails."""
    
    html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to NudgeLead</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F5F5F4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F5F5F4; padding: 32px 0;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px;">

                    <!-- Greeting -->
                    <tr>
                        <td style="padding: 0 32px 20px 32px;">
                            <div style="color: #374151; font-size: 16px; line-height: 1.7;">Hey {first_name},</div>
                        </td>
                    </tr>

                    <!-- Main Content -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="color: #374151; font-size: 16px; line-height: 1.7;">
                                <p style="margin: 0 0 16px 0;">Most leads don't go cold because they weren't interested…</p>
                                <p style="margin: 0 0 16px 0;"><strong>They go cold because the follow-up wasn't strong enough.</strong></p>
                                <p style="margin: 0 0 20px 0;">That's exactly why I built NudgeLead.</p>
                                <p style="margin: 0 0 16px 0;">Instead of guessing what to say or when to say it, NudgeLead gives you:</p>
                            </div>
                        </td>
                    </tr>

                    <!-- Benefits List -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F0FDF4; border-radius: 12px; border-left: 4px solid #0F4C3A;">
                                <tr>
                                    <td style="padding: 20px 24px;">
                                        <div style="color: #166534; font-size: 15px; line-height: 2;">
                                            <div style="display: flex; align-items: center; margin-bottom: 4px;">• <strong style="margin-left: 8px;">The right message</strong></div>
                                            <div style="display: flex; align-items: center; margin-bottom: 4px;">• <strong style="margin-left: 8px;">At the right time</strong></div>
                                            <div style="display: flex; align-items: center;">• <strong style="margin-left: 8px;">With a reason your lead will actually respond</strong></div>
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Divider -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="border-top: 1px solid #E5E7EB;"></div>
                        </td>
                    </tr>

                    <!-- Quick Start Hero -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0F4C3A; border-radius: 14px;">
                                <tr>
                                    <td style="padding: 28px;">
                                        <div style="color: #FFFFFF; font-size: 20px; font-weight: 700; line-height: 1.3; margin-bottom: 16px;">Here's the fastest way to see it work:</div>
                                        <div style="color: #D1D5DB; font-size: 15px; line-height: 2;">
                                            <div style="margin-bottom: 8px;"><span style="background: #FFFFFF; color: #0F4C3A; padding: 2px 10px; border-radius: 20px; font-weight: 700; margin-right: 10px;">1</span> Add one lead (someone you haven't talked to in a few days)</div>
                                            <div style="margin-bottom: 8px;"><span style="background: #FFFFFF; color: #0F4C3A; padding: 2px 10px; border-radius: 20px; font-weight: 700; margin-right: 10px;">2</span> Tap "Generate Follow-Up"</div>
                                            <div><span style="background: #FFFFFF; color: #0F4C3A; padding: 2px 10px; border-radius: 20px; font-weight: 700; margin-right: 10px;">3</span> Send one of the messages</div>
                                        </div>
                                        <div style="margin-top: 20px;">
                                            <a href="https://nudgelead.com/app/leads" style="display: inline-block; background-color: #FFFFFF; color: #0F4C3A; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-size: 15px; font-weight: 700;">Add Your First Lead &rarr;</a>
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- The Difference -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="color: #374151; font-size: 16px; line-height: 1.7;">
                                <p style="margin: 0 0 16px 0;">That's it.</p>
                                <p style="margin: 0 0 16px 0;">You'll immediately see the difference between:</p>
                            </div>
                        </td>
                    </tr>

                    <!-- Comparison -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="padding: 16px 20px; background-color: #FEF2F2; border-radius: 10px 10px 0 0; border-bottom: 1px solid #FECACA;">
                                        <div style="color: #991B1B; font-size: 14px; font-weight: 600; margin-bottom: 4px;">❌ Generic</div>
                                        <div style="color: #7F1D1D; font-size: 15px; font-style: italic;">"Just checking in…"</div>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 16px 20px; background-color: #F0FDF4; border-radius: 0 0 10px 10px;">
                                        <div style="color: #166534; font-size: 14px; font-weight: 600; margin-bottom: 4px;">✓ NudgeLead</div>
                                        <div style="color: #15803D; font-size: 15px; font-style: italic;">Messages that actually get replies.</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Closing -->
                    <tr>
                        <td style="padding: 0 32px 24px 32px;">
                            <div style="color: #374151; font-size: 16px; line-height: 1.7;">
                                <p style="margin: 0 0 16px 0;"><strong>If you try it today, you'll probably have a response by tomorrow.</strong></p>
                                <p style="margin: 0 0 20px 0;">Let me know how it goes — I'd love your feedback.</p>
                            </div>
                        </td>
                    </tr>

                    <!-- Signature -->
                    <tr>
                        <td style="padding: 0 32px 32px 32px;">
                            <div style="color: #374151; font-size: 16px; line-height: 1.5;">
                                <p style="margin: 0;">— Nathan</p>
                                <p style="margin: 4px 0 0 0; color: #6B7280; font-size: 14px;">NudgeLead</p>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 24px 32px; border-top: 1px solid #E5E7EB;">
                            <div style="text-align: center; color: #9CA3AF; font-size: 12px; line-height: 1.6;">
                                <p style="margin: 0;">NudgeLead — your AI follow-up assistant</p>
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>"""
    return html


def generate_welcome_email_text(first_name: str) -> str:
    """Generate welcome email plain text version."""
    
    text = f"""Hey {first_name},

Most leads don't go cold because they weren't interested…

They go cold because the follow-up wasn't strong enough.

That's exactly why I built NudgeLead.

Instead of guessing what to say or when to say it, NudgeLead gives you:
• The right message
• At the right time
• With a reason your lead will actually respond

---

Here's the fastest way to see it work:

1. Add one lead (someone you haven't talked to in a few days)
2. Tap "Generate Follow-Up"
3. Send one of the messages

That's it.

Add Your First Lead: https://nudgelead.com/app/leads

---

You'll immediately see the difference between:
"Just checking in…"

vs.

Messages that actually get replies.

---

If you try it today, you'll probably have a response by tomorrow.

Let me know how it goes — I'd love your feedback.

— Nathan
NudgeLead
"""
    return text


async def send_welcome_email(user_email: str, user_name: str) -> dict:
    """Send welcome email to a newly signed up user."""
    try:
        first_name = user_name.split()[0] if user_name else "there"
        
        html_content = generate_welcome_email_html(first_name)
        text_content = generate_welcome_email_text(first_name)
        
        sender_email = os.environ.get("SENDER_EMAIL", "Followup@team.nudgelead.com")
        
        params = {
            "from": f"Nathan from NudgeLead <{sender_email}>",
            "to": [user_email],
            "subject": f"Welcome to NudgeLead, {first_name}!",
            "html": html_content,
            "text": text_content,
        }
        
        email_result = await asyncio.to_thread(resend.Emails.send, params)
        
        # Log the email
        log_entry = {
            "log_id": f"welcome_{uuid.uuid4().hex[:12]}",
            "email_type": "welcome",
            "to_email": user_email,
            "user_name": user_name,
            "resend_id": email_result.get("id") if isinstance(email_result, dict) else str(email_result),
            "status": "sent",
            "sent_at": datetime.now(timezone.utc).isoformat()
        }
        await db.email_logs.insert_one(log_entry)
        
        logger.info(f"Welcome email sent to {user_email}")
        return {"status": "sent", "email": user_email, "resend_id": log_entry["resend_id"]}
        
    except Exception as e:
        logger.error(f"Failed to send welcome email to {user_email}: {e}")
        
        # Log the failure
        log_entry = {
            "log_id": f"welcome_{uuid.uuid4().hex[:12]}",
            "email_type": "welcome",
            "to_email": user_email,
            "user_name": user_name,
            "status": "failed",
            "error_message": str(e),
            "sent_at": datetime.now(timezone.utc).isoformat()
        }
        await db.email_logs.insert_one(log_entry)
        
        return {"status": "failed", "email": user_email, "error": str(e)}


# Manual welcome email endpoint for testing
@api_router.post("/email/send-welcome")
async def send_welcome_email_endpoint(user: dict = Depends(get_current_user)):
    """Manually send welcome email to current user (for testing)"""
    user_email = user.get("email")
    user_name = user.get("name", "")
    
    result = await send_welcome_email(user_email, user_name)
    return result

# ============ DAILY ANALYTICS EMAIL ============

def _pct_bar(pct: float) -> str:
    """Return an inline HTML bar for a percentage value."""
    w = max(2, min(100, round(pct)))
    return f'<div style="background:#E8F3F1;border-radius:4px;height:10px;width:100%;"><div style="background:#0F4C3A;border-radius:4px;height:10px;width:{w}%;"></div></div>'


def generate_analytics_email_html(data: dict) -> str:
    total_pv = data.get("total_page_views", 0)
    unique = data.get("unique_visitors", 0)
    trials = data.get("start_trial_clicks", 0)
    signups = data.get("signups", 0)
    conv = data.get("conversion_rate", 0)
    sources = data.get("traffic_sources", {})
    devices = data.get("devices", {})
    browsers = data.get("browsers", {})
    locations = data.get("locations", [])
    source_total = max(sum(sources.values()), 1)
    date_str = datetime.now(timezone.utc).strftime("%B %d, %Y")

    source_rows = ""
    colors = {"Direct": "#44403C", "Organic": "#0F4C3A", "Social": "#0369A1", "Referral": "#B45309"}
    for name in ["Direct", "Organic", "Social", "Referral"]:
        count = sources.get(name, 0)
        pct = round(count / source_total * 100, 1) if source_total else 0
        c = colors.get(name, "#57534E")
        source_rows += f"""
        <tr>
          <td style="padding:8px 0;font-size:14px;color:#1C1917;font-weight:600;">{name}</td>
          <td style="padding:8px 12px;width:50%;">{_pct_bar(pct)}</td>
          <td style="padding:8px 0;font-size:14px;color:#57534E;text-align:right;">{count} <span style="color:#A8A29E;">({pct}%)</span></td>
        </tr>"""

    # Device rows
    device_total = max(sum(devices.values()), 1)
    device_rows = ""
    device_icons = {"Desktop": "&#128187;", "Mobile": "&#128241;", "Tablet": "&#128195;"}
    for name in ["Desktop", "Mobile", "Tablet"]:
        count = devices.get(name, 0)
        if count == 0:
            continue
        pct = round(count / device_total * 100, 1)
        icon = device_icons.get(name, "")
        device_rows += f"""
        <tr>
          <td style="padding:6px 0;font-size:14px;color:#1C1917;font-weight:600;">{icon} {name}</td>
          <td style="padding:6px 12px;width:50%;">{_pct_bar(pct)}</td>
          <td style="padding:6px 0;font-size:14px;color:#57534E;text-align:right;">{count} <span style="color:#A8A29E;">({pct}%)</span></td>
        </tr>"""

    # Browser rows
    browser_rows = ""
    browser_total = max(sum(browsers.values()), 1)
    for name, count in sorted(browsers.items(), key=lambda x: -x[1])[:5]:
        pct = round(count / browser_total * 100, 1)
        browser_rows += f"""
        <tr>
          <td style="padding:6px 0;font-size:14px;color:#1C1917;font-weight:600;">{name}</td>
          <td style="padding:6px 12px;width:50%;">{_pct_bar(pct)}</td>
          <td style="padding:6px 0;font-size:14px;color:#57534E;text-align:right;">{count} <span style="color:#A8A29E;">({pct}%)</span></td>
        </tr>"""

    # Location rows
    location_rows = ""
    for loc in locations[:5]:
        location_rows += f"""
        <tr>
          <td style="padding:6px 0;font-size:14px;color:#1C1917;">{loc['location']}</td>
          <td style="padding:6px 0;font-size:14px;color:#57534E;text-align:right;font-weight:600;">{loc['count']}</td>
        </tr>"""

    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F5F5F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:24px 16px;">

  <!-- Header -->
  <div style="background:#0F4C3A;border-radius:12px 12px 0 0;padding:28px 32px;text-align:center;">
    <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">Daily Analytics Report</h1>
    <p style="margin:6px 0 0;color:#A7F3D0;font-size:14px;">{date_str}</p>
  </div>

  <!-- Main card -->
  <div style="background:#fff;border-radius:0 0 12px 12px;padding:32px;border:1px solid #E7E5E4;border-top:none;">

    <!-- KPI Grid -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
      <tr>
        <td style="text-align:center;padding:12px 8px;background:#FAFAF9;border-radius:8px;">
          <div style="font-size:28px;font-weight:800;color:#0F4C3A;">{total_pv}</div>
          <div style="font-size:12px;color:#78716C;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Page Views</div>
        </td>
        <td width="12"></td>
        <td style="text-align:center;padding:12px 8px;background:#FAFAF9;border-radius:8px;">
          <div style="font-size:28px;font-weight:800;color:#0F4C3A;">{unique}</div>
          <div style="font-size:12px;color:#78716C;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Unique Visitors</div>
        </td>
        <td width="12"></td>
        <td style="text-align:center;padding:12px 8px;background:#FAFAF9;border-radius:8px;">
          <div style="font-size:28px;font-weight:800;color:#0F4C3A;">{conv}%</div>
          <div style="font-size:12px;color:#78716C;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Conversion</div>
        </td>
      </tr>
    </table>

    <!-- Funnel -->
    <h2 style="font-size:15px;color:#1C1917;margin:0 0 12px;font-weight:700;">Funnel</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
      <tr>
        <td style="padding:10px 16px;background:#FAFAF9;border-radius:8px 8px 0 0;border-bottom:1px solid #F5F5F4;">
          <span style="font-size:14px;color:#57534E;">Start Trial Clicks</span>
        </td>
        <td style="padding:10px 16px;background:#FAFAF9;border-radius:8px 8px 0 0;border-bottom:1px solid #F5F5F4;text-align:right;">
          <span style="font-size:18px;font-weight:700;color:#1C1917;">{trials}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 16px;background:#FAFAF9;border-radius:0 0 8px 8px;">
          <span style="font-size:14px;color:#57534E;">Signups</span>
        </td>
        <td style="padding:10px 16px;background:#FAFAF9;border-radius:0 0 8px 8px;text-align:right;">
          <span style="font-size:18px;font-weight:700;color:#1C1917;">{signups}</span>
        </td>
      </tr>
    </table>

    <!-- Traffic Sources -->
    <h2 style="font-size:15px;color:#1C1917;margin:0 0 12px;font-weight:700;">Traffic Sources</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      {source_rows}
    </table>

    <!-- Devices -->
    {"" if not device_rows else f'''
    <h2 style="font-size:15px;color:#1C1917;margin:0 0 12px;font-weight:700;">Devices</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      {device_rows}
    </table>
    '''}

    <!-- Browsers -->
    {"" if not browser_rows else f'''
    <h2 style="font-size:15px;color:#1C1917;margin:0 0 12px;font-weight:700;">Top Browsers</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      {browser_rows}
    </table>
    '''}

    <!-- Locations -->
    {"" if not location_rows else f'''
    <h2 style="font-size:15px;color:#1C1917;margin:0 0 12px;font-weight:700;">Top Locations</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      {location_rows}
    </table>
    '''}

    <div style="text-align:center;padding-top:8px;">
      <a href="{FRONTEND_URL}/app/admin" style="display:inline-block;padding:12px 28px;background:#0F4C3A;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">View Full Dashboard</a>
    </div>
  </div>

  <!-- Footer -->
  <p style="text-align:center;font-size:12px;color:#A8A29E;margin-top:20px;">NudgeLead Analytics &mdash; Sent automatically each morning</p>
</div>
</body></html>"""


async def send_daily_analytics_email():
    """Send the daily analytics report email to all admin users."""
    logger.info("=== ANALYTICS EMAIL JOB STARTED ===")

    # Compute yesterday's summary
    since = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    match = {"timestamp": {"$gte": since}}

    pipeline = [
        {"$match": match},
        {"$facet": {
            "page_views": [{"$match": {"event_type": "page_view"}}, {"$count": "n"}],
            "unique_sessions": [{"$match": {"event_type": "page_view"}}, {"$group": {"_id": "$session_id"}}, {"$count": "n"}],
            "start_trial_clicks": [
                {"$match": {"event_type": {"$in": ["start_trial", "button_click"]}, "metadata.label": {"$regex": "(?i)start.*trial"}}},
                {"$count": "n"},
            ],
            "signups": [{"$match": {"event_type": "signup"}}, {"$count": "n"}],
        }},
    ]
    result = await db.analytics_events.aggregate(pipeline).to_list(1)
    r = result[0] if result else {}

    total_pv = r.get("page_views", [{}])[0].get("n", 0)
    unique = r.get("unique_sessions", [{}])[0].get("n", 0)
    trials = r.get("start_trial_clicks", [{}])[0].get("n", 0)
    signups = r.get("signups", [{}])[0].get("n", 0)
    conv = round((signups / unique * 100), 2) if unique > 0 else 0

    pv_events = await db.analytics_events.find(
        {**match, "event_type": "page_view"},
        {"_id": 0, "referrer": 1, "utm_source": 1, "utm_medium": 1, "session_id": 1},
    ).to_list(5000)
    source_sessions = {}
    for ev in pv_events:
        sid = ev.get("session_id")
        if sid not in source_sessions:
            source_sessions[sid] = _classify_source(ev.get("referrer"), ev.get("utm_source"), ev.get("utm_medium"))
    traffic_sources = {"Direct": 0, "Organic": 0, "Social": 0, "Referral": 0}
    for src in source_sessions.values():
        traffic_sources[src] = traffic_sources.get(src, 0) + 1

    # Device, browser, location aggregations
    agg = {
        "devices": [
            {"$match": {**match, "event_type": "page_view", "device_type": {"$ne": None}}},
            {"$group": {"_id": "$device_type", "count": {"$sum": 1}}},
        ],
        "browsers": [
            {"$match": {**match, "event_type": "page_view", "browser": {"$ne": None}}},
            {"$group": {"_id": "$browser", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}}, {"$limit": 5},
        ],
        "locations": [
            {"$match": {**match, "event_type": "page_view", "state": {"$ne": None}}},
            {"$group": {"_id": {"city": "$city", "state": "$state"}, "count": {"$sum": 1}}},
            {"$sort": {"count": -1}}, {"$limit": 5},
        ],
    }
    devices = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg["devices"])}
    browsers = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg["browsers"])}
    locations = [{"location": f"{d['_id'].get('city','')}, {d['_id'].get('state','')}" if d["_id"].get("city") else d["_id"].get("state",""), "count": d["count"]} async for d in db.analytics_events.aggregate(agg["locations"])]

    data = {
        "total_page_views": total_pv,
        "unique_visitors": unique,
        "start_trial_clicks": trials,
        "signups": signups,
        "conversion_rate": conv,
        "traffic_sources": traffic_sources,
        "devices": devices,
        "browsers": browsers,
        "locations": locations,
    }

    html = generate_analytics_email_html(data)

    # Send to all admins
    admins = await db.users.find({"role": "admin"}, {"_id": 0, "email": 1, "name": 1}).to_list(50)
    sent = 0
    for admin in admins:
        if not admin.get("email"):
            continue
        try:
            params = {
                "from": f"NudgeLead <{SENDER_EMAIL}>",
                "to": [admin["email"]],
                "subject": "Daily NudgeLead Analytics Report",
                "html": html,
            }
            await asyncio.to_thread(resend.Emails.send, params)
            sent += 1
        except Exception as e:
            logger.error(f"Analytics email failed for {admin['email']}: {e}")

    logger.info(f"=== ANALYTICS EMAIL JOB DONE — sent to {sent} admin(s) ===")


async def run_daily_email_job():
    """Scheduled job to send daily summary emails to all users with leads due today"""
    job_start = datetime.now(timezone.utc)
    logger.info(f"=== DAILY EMAIL JOB STARTED at {job_start.isoformat()} ===")
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Find all users who have leads due today
    pipeline = [
        {"$match": {"follow_up_date": today}},
        {"$group": {"_id": "$user_id", "leads_count": {"$sum": 1}}}
    ]
    
    users_with_leads = await db.leads.aggregate(pipeline).to_list(1000)
    
    results = {
        "job_started_at": job_start.isoformat(),
        "total_users": len(users_with_leads),
        "sent": 0,
        "failed": 0,
        "skipped": 0
    }
    
    for user_data in users_with_leads:
        user_id = user_data["_id"]
        try:
            result = await _send_daily_summary_to_user(user_id)
            if result["status"] == "sent":
                results["sent"] += 1
            elif result["status"] == "skipped":
                results["skipped"] += 1
            else:
                results["failed"] += 1
        except Exception as e:
            results["failed"] += 1
            logger.error(f"Error processing user {user_id}: {e}")
    
    job_end = datetime.now(timezone.utc)
    results["job_ended_at"] = job_end.isoformat()
    results["duration_seconds"] = (job_end - job_start).total_seconds()
    
    # Log job results to database
    job_log = {
        "log_id": f"job_{uuid.uuid4().hex[:12]}",
        "job_type": "daily_email_summary",
        **results
    }
    await db.job_logs.insert_one(job_log)
    
    logger.info(f"=== DAILY EMAIL JOB COMPLETED: {results['sent']} sent, {results['failed']} failed, {results['skipped']} skipped in {results['duration_seconds']:.2f}s ===")

# ============ EMAIL LOG ENDPOINTS (User-facing only) ============

@api_router.get("/email/logs")
async def get_email_logs(user: dict = Depends(get_current_user), limit: int = 50):
    """Get email logs for the current user"""
    logs = await db.email_logs.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("sent_at", -1).to_list(limit)
    
    return {"logs": logs}

# ============ INTERNAL API (Scheduler-triggered, not publicly documented) ============

@api_router.post("/internal/daily-summary")
async def internal_trigger_daily_summary(request: Request):
    """
    Internal endpoint for scheduled daily email summary.
    - Requires X-Internal-Secret header matching INTERNAL_API_SECRET env var
    - Not publicly documented or exposed in navigation
    - Designed to be called by internal scheduler or cron job
    """
    # Validate internal secret from header (not query string)
    internal_secret = os.environ.get("INTERNAL_API_SECRET")
    if not internal_secret:
        logger.error("INTERNAL_API_SECRET not configured")
        raise HTTPException(status_code=500, detail="Internal configuration error")
    
    provided_secret = request.headers.get("X-Internal-Secret")
    if not provided_secret or provided_secret != internal_secret:
        logger.warning(f"Unauthorized internal API access attempt from {request.client.host}")
        raise HTTPException(status_code=403, detail="Forbidden")
    
    # Execute the daily email job
    logger.info(f"Internal daily summary triggered via API from {request.client.host}")
    
    try:
        await run_daily_email_job()
        
        # Get latest job log
        latest_log = await db.job_logs.find_one(
            {"job_type": "daily_email_summary"},
            {"_id": 0},
            sort=[("job_started_at", -1)]
        )
        
        return {
            "status": "success",
            "message": "Daily email summary job completed",
            "results": latest_log
        }
    except Exception as e:
        logger.error(f"Internal daily summary job failed: {e}")
        raise HTTPException(status_code=500, detail=f"Job execution failed: {str(e)}")

# Debug endpoint to check current user's role
@api_router.get("/debug/whoami")
async def debug_whoami(user: dict = Depends(get_current_user)):
    """Debug endpoint to check current user info including role"""
    return {
        "user_id": user.get("user_id"),
        "email": user.get("email"),
        "name": user.get("name"),
        "role": user.get("role", "NOT SET"),
        "has_role_field": "role" in user
    }

@api_router.get("/debug/db-info")
async def debug_db_info():
    return {
        "DB_NAME_env": os.environ.get("DB_NAME"),
        "Mongo_database_name": db.name
    }

# ============ ADMIN SETUP ENDPOINT ============
# Self-service endpoint to promote a user to admin

class AdminSetupRequest(BaseModel):
    email: str
    secret_key: Optional[str] = None

@api_router.post("/admin/setup")
async def setup_admin(request_data: AdminSetupRequest):
    """
    Self-service admin setup endpoint.
    - If no admins exist: Works without secret key (first-time setup)
    - If admins exist: Requires secret key
    """
    # Check if any admins already exist
    admin_count = await db.users.count_documents({"role": "admin"})
    
    # Secret key for subsequent admin creations (can be overridden via env var)
    secret_key = os.environ.get("ADMIN_SECRET_KEY", "OQWVTQSTD6se1nq7a94d26VW_6WLYIXHjb85vf8CTuc")
    
    if admin_count > 0:
        # Admins exist - require secret key
        if request_data.secret_key != secret_key:
            raise HTTPException(
                status_code=403, 
                detail="Admin already exists. Secret key required for additional admins."
            )
    
    # Find the user by email
    user = await db.users.find_one({"email": request_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(
            status_code=404, 
            detail=f"User with email {request_data.email} not found. Please sign up first."
        )
    
    # Check if already admin
    if user.get("role") == "admin":
        return {"message": f"{request_data.email} is already an admin", "success": True}
    
    # Promote to admin
    await db.users.update_one(
        {"email": request_data.email},
        {"$set": {"role": "admin"}}
    )
    
    logger.info(f"ADMIN SETUP: {request_data.email} promoted to admin")
    
    return {
        "message": f"Successfully promoted {request_data.email} to admin",
        "success": True,
        "email": request_data.email
    }


class PasswordResetRequest(BaseModel):
    email: str
    new_password: str
    admin_secret: str


@api_router.post("/admin/reset-user-password")
async def admin_reset_user_password(request_data: PasswordResetRequest):
    """
    Admin endpoint to reset a user's password.
    This fixes users who were created via Stripe but have the wrong password field name.
    Requires admin secret key.
    """
    import bcrypt
    
    secret_key = os.environ.get("ADMIN_SECRET_KEY", "OQWVTQSTD6se1nq7a94d26VW_6WLYIXHjb85vf8CTuc")
    
    if request_data.admin_secret != secret_key:
        raise HTTPException(status_code=403, detail="Invalid admin secret key")
    
    # Find the user
    user = await db.users.find_one({"email": request_data.email.lower()}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail=f"User with email {request_data.email} not found")
    
    # Hash the new password
    hashed_password = bcrypt.hashpw(request_data.new_password.encode('utf-8'), bcrypt.gensalt())
    
    # Update user with password_hash and remove old password field if exists
    update_ops = {
        "$set": {"password_hash": hashed_password.decode('utf-8')},
    }
    
    # Remove the old "password" field if it exists
    if "password" in user:
        update_ops["$unset"] = {"password": ""}
    
    await db.users.update_one(
        {"email": request_data.email.lower()},
        update_ops
    )
    
    logger.info(f"ADMIN: Password reset for {request_data.email}")
    
    return {
        "message": f"Password successfully reset for {request_data.email}",
        "success": True
    }


# ============ EMAIL FOLLOW-UP PAGE ENDPOINTS ============

async def generate_full_ai_drafts_for_lead(lead: dict, user_name: str) -> dict:
    """Generate confident, sales-driven AI drafts (email, text, phone) for a lead"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    first_name = lead.get('first_name', 'there')
    notes = lead.get('notes', 'No notes')
    situation = lead.get('situation', 'Unknown')
    last_sent = lead.get('last_sent_message', '')
    follow_up_count = lead.get('follow_up_count', 0)
    contact_status = lead.get('contact_status', 'new')
    agent_first = user_name.split()[0] if user_name else 'there'
    
    # Determine lead state for tone adjustment
    is_stale = lead.get('days_overdue', 0) > 14
    is_new = follow_up_count == 0
    was_ignored = follow_up_count > 2 and contact_status == "new"
    
    # Determine context for fallback
    if "actively" in situation.lower():
        urgency_trigger = "rates and inventory are shifting quickly"
        context_ref = "your active home search"
    elif "pre-approved" in notes.lower() or "preapproved" in notes.lower():
        urgency_trigger = "your pre-approval window"
        context_ref = "your pre-approval and next steps"
    elif "looking" in situation.lower():
        urgency_trigger = "the best listings go fast"
        context_ref = "finding the right property"
    else:
        urgency_trigger = "timing in this market"
        context_ref = "your real estate plans"
    
    # Determine subject line for fallback based on situation
    if "actively" in situation.lower():
        fallback_subject = "Still looking for a home?"
    elif "pre-approved" in notes.lower() or "preapproved" in notes.lower():
        fallback_subject = "Quick question about your timeline"
    elif "looking" in situation.lower():
        fallback_subject = "Homes moving fast right now"
    else:
        fallback_subject = "Want to see what's available?"
    
    # Default fallback messages - confident, not passive
    fallback = {
        "email_subject": fallback_subject,
        "email_draft": f"Hi {first_name},\n\nFollowing up on our conversation about {context_ref}. I've got some updates I think you'll want to hear.\n\nWhen's a good time for a quick call this week? I'm flexible — just let me know what works.\n\n{agent_first}",
        "text_draft": f"Hey {first_name}, following up on {context_ref}. Got time for a quick call today or tomorrow? - {agent_first}",
        "phone_script": f"""OPENING:
"Hey {first_name}, it's {agent_first} — wanted to quickly follow up on our conversation about {context_ref}."

CONTEXT:
"Last time we spoke, you mentioned [reference specific detail from your notes]. Just wanted to see where things stand."

ENGAGEMENT QUESTION:
"Where are you at with that right now?"

VALUE REINFORCEMENT:
"Most people in your situation want to move forward while {urgency_trigger}. I want to make sure you're in a good position."

NEXT STEP:
"Does it make sense to get something on the calendar while we're talking? I've got availability this week."

OBJECTION HANDLING:
• If "I'm busy": "No problem — what's a better time later today or tomorrow?"
• If "Still thinking about it": "Totally fair — what's the main thing you're weighing right now?"
• If "Need to talk to my partner/spouse": "Got it — when would be a good time for us to reconnect after that conversation?"

VOICEMAIL:
"Hey {first_name}, it's {agent_first}. Quick follow-up on {context_ref}. Give me a call back when you get a chance — or I'll try you again soon.\"""",
        "reason": f"Time to reconnect with {lead_name} about their real estate needs."
    }
    
    if not api_key:
        return fallback
    
    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"draft_gen_{uuid.uuid4().hex[:8]}",
            system_message="""You are an expert sales communication writer for real estate agents. Generate personalized, CONFIDENT follow-up messages.

=== EMAIL ===
Generate TWO separate fields:
- "email_subject": 3-8 words max, sparks curiosity or relevance, never generic like "Following up"
- "email_draft": Professional but warm body, 3-6 sentences. Do NOT include "Subject:" in body. Sign with agent's first name only.

SUBJECT LINE RULES:
- 3-8 words only
- No spammy language, no ALL CAPS, no excessive punctuation, no emojis
- Focus on relevance or timing
- Good examples: "Still planning to move?", "Quick question about your timeline", "Homes moving fast right now"

=== TEXT (SMS) ===
Under 90 words. Direct, casual but professional. No fluff. End with question.

=== PHONE SCRIPT ===
Generate a CONFIDENT, CONVERSION-FOCUSED call script. NOT passive. NOT apologetic. NOT generic.

REQUIRED 7 SECTIONS:

1. OPENING: Confident, assumes relationship
2. CONTEXT: Reference specific details from notes
3. ENGAGEMENT QUESTION: Direct, NOT "just checking in"
4. VALUE REINFORCEMENT: Create natural urgency
5. NEXT STEP ASK: Assumptive close
6. OBJECTION HANDLING: 3 quick confident responses
7. VOICEMAIL: Short, direct version

=== TONE RULES ===
DO: Be confident, direct, warm but efficient. Assume interest. Move toward decision.
DON'T: Say "just checking in", over-apologize, sound uncertain, beg, ramble.
Sound like a TOP 10% sales professional.

=== REASON ===
One sentence explaining why this follow-up is timely.

Output ONLY valid JSON:
{
  "email_subject": "Your 3-8 word subject line",
  "email_draft": "Hey [Name],\\n\\nYour email body...",
  "text_draft": "...",
  "phone_script": "OPENING:\\n...\\n\\nCONTEXT:\\n...\\n\\nENGAGEMENT QUESTION:\\n...\\n\\nVALUE REINFORCEMENT:\\n...\\n\\nNEXT STEP:\\n...\\n\\nOBJECTION HANDLING:\\n...\\n\\nVOICEMAIL:\\n...",
  "reason": "..."
}"""
        ).with_model("openai", "gpt-4o-mini")
        
        # Build context for AI
        tone_adjustment = ""
        if is_stale:
            tone_adjustment = "Lead is STALE (14+ days) — increase urgency slightly, be more direct."
        elif is_new:
            tone_adjustment = "Lead is NEW — be consultative but confident, focus on understanding needs."
        elif was_ignored:
            tone_adjustment = "Previous attempts were IGNORED — be slightly more direct, emphasize unique value."
        
        prompt = f"""Generate follow-up messages for:

Lead: {lead_name}
Situation: {situation}
Notes: {notes}
Last message sent: {last_sent if last_sent else 'None'}
Follow-up count: {follow_up_count}
Agent name: {user_name}

{tone_adjustment}

Create confident, professional messages that a top performer would send."""
        
        response = await asyncio.wait_for(
            chat.send_message(UserMessage(text=prompt)),
            timeout=15.0
        )
        
        # Parse JSON response
        import json
        try:
            response_text = response.strip()
            if response_text.startswith("```json"):
                response_text = response_text[7:]
            if response_text.startswith("```"):
                response_text = response_text[3:]
            if response_text.endswith("```"):
                response_text = response_text[:-3]
            
            parsed = json.loads(response_text)
            return {
                "email_subject": parsed.get("email_subject", fallback["email_subject"]),
                "email_draft": parsed.get("email_draft", fallback["email_draft"]),
                "text_draft": parsed.get("text_draft", fallback["text_draft"]),
                "phone_script": parsed.get("phone_script", fallback["phone_script"]),
                "reason": parsed.get("reason", fallback["reason"])
            }
        except json.JSONDecodeError:
            return {
                "email_subject": fallback["email_subject"],
                "email_draft": response[:500] if len(response) > 100 else fallback["email_draft"],
                "text_draft": fallback["text_draft"],
                "phone_script": fallback["phone_script"],
                "reason": fallback["reason"]
            }
            
    except asyncio.TimeoutError:
        logger.warning(f"AI draft generation timed out for lead {lead.get('lead_id')}")
        return fallback
    except Exception as e:
        logger.error(f"AI draft generation error: {e}")
        return fallback


@api_router.get("/follow-up")
async def get_follow_up_draft(
    leadId: str,
    type: str = "email",
    user: dict = Depends(get_current_user)
):
    """Get pre-generated follow-up draft for the follow-up page"""
    
    # Track page load
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_type": "followup_page_loaded",
        "user_id": user["user_id"],
        "lead_id": leadId,
        "message_type": type,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Get the lead
    lead = await db.leads.find_one({
        "lead_id": leadId,
        "user_id": user["user_id"]
    }, {"_id": 0})
    
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Check for existing draft (created within last 48 hours)
    cutoff = (datetime.now(timezone.utc) - timedelta(hours=48)).isoformat()
    existing_draft = await db.email_followup_drafts.find_one({
        "lead_id": leadId,
        "user_id": user["user_id"],
        "status": "pending",
        "created_at": {"$gte": cutoff}
    }, {"_id": 0})
    
    if existing_draft:
        # Use existing draft
        draft = existing_draft
    else:
        # Generate new draft (this should rarely happen if daily email works correctly)
        logger.info(f"Generating on-demand draft for lead {leadId}")
        user_name = user.get("name", "Agent")
        ai_drafts = await generate_full_ai_drafts_for_lead(lead, user_name)
        
        # Get FIS score
        fis_data = await update_user_fis(user["user_id"])
        
        draft = {
            "draft_id": f"draft_{uuid.uuid4().hex[:12]}",
            "lead_id": leadId,
            "user_id": user["user_id"],
            "ai_email_subject": ai_drafts.get("email_subject", "Quick follow-up"),
            "ai_message_email": ai_drafts["email_draft"],
            "ai_message_text": ai_drafts["text_draft"],
            "ai_message_phone": ai_drafts["phone_script"],
            "ai_reason": ai_drafts["reason"],
            "suggested_next_date": calculate_suggested_followup_date(
                lead.get("situation"), 
                is_after_contact=True
            ),
            "fis_score": fis_data.get("score", 0),
            "message_type_default": type,
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=48)).isoformat()
        }
        
        await db.email_followup_drafts.insert_one(draft)
    
    # Build context
    lead_name = f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    context_parts = []
    if lead.get("situation") and lead.get("situation") != "Unknown":
        context_parts.append(lead.get("situation"))
    if lead.get("lead_source"):
        context_parts.append(f"via {lead.get('lead_source')}")
    if lead.get("notes"):
        context_parts.append(lead.get("notes")[:100])
    lead_context = " • ".join(context_parts) if context_parts else "No additional context"
    
    # Select appropriate message based on type
    if type == "text":
        ai_message = draft.get("ai_message_text", draft.get("ai_message_email", ""))
    elif type == "phone":
        ai_message = draft.get("ai_message_phone", draft.get("ai_message_email", ""))
    else:
        ai_message = draft.get("ai_message_email", "")
    
    return {
        "draft_id": draft.get("draft_id"),
        "lead_id": leadId,
        "lead_name": lead_name,
        "lead_email": lead.get("email"),
        "lead_phone": lead.get("phone"),
        "lead_situation": lead.get("situation"),
        "lead_context": lead_context,
        "ai_email_subject": draft.get("ai_email_subject", "Quick follow-up"),
        "ai_message_email": draft.get("ai_message_email", ""),
        "ai_message_text": draft.get("ai_message_text", ""),
        "ai_message_phone": draft.get("ai_message_phone", ""),
        "ai_reason": draft.get("ai_reason", ""),
        "suggested_next_date": draft.get("suggested_next_date", ""),
        "fis_score": draft.get("fis_score", 0),
        "message_type": type,
        "created_at": draft.get("created_at", "")
    }


@api_router.post("/follow-up/{draft_id}/regenerate")
async def regenerate_follow_up_draft(
    draft_id: str,
    user: dict = Depends(get_current_user)
):
    """Regenerate AI message for a follow-up draft"""
    
    # Get existing draft
    draft = await db.email_followup_drafts.find_one({
        "draft_id": draft_id,
        "user_id": user["user_id"]
    }, {"_id": 0})
    
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    # Get the lead
    lead = await db.leads.find_one({
        "lead_id": draft["lead_id"],
        "user_id": user["user_id"]
    }, {"_id": 0})
    
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Track regenerate event
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_type": "followup_regenerate_clicked",
        "user_id": user["user_id"],
        "lead_id": draft["lead_id"],
        "draft_id": draft_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Generate new drafts
    user_name = user.get("name", "Agent")
    ai_drafts = await generate_full_ai_drafts_for_lead(lead, user_name)
    
    # Update the draft
    await db.email_followup_drafts.update_one(
        {"draft_id": draft_id},
        {"$set": {
            "ai_email_subject": ai_drafts.get("email_subject", "Quick follow-up"),
            "ai_message_email": ai_drafts["email_draft"],
            "ai_message_text": ai_drafts["text_draft"],
            "ai_message_phone": ai_drafts["phone_script"],
            "ai_reason": ai_drafts["reason"],
            "regenerated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {
        "success": True,
        "ai_email_subject": ai_drafts.get("email_subject", "Quick follow-up"),
        "ai_message_email": ai_drafts["email_draft"],
        "ai_message_text": ai_drafts["text_draft"],
        "ai_message_phone": ai_drafts["phone_script"],
        "ai_reason": ai_drafts["reason"]
    }


@api_router.post("/follow-up/{draft_id}/mark-sent")
async def mark_follow_up_sent(
    draft_id: str,
    request: MarkAsSentRequest,
    user: dict = Depends(get_current_user)
):
    """Mark follow-up as sent and schedule next follow-up"""
    
    # Get existing draft
    draft = await db.email_followup_drafts.find_one({
        "draft_id": draft_id,
        "user_id": user["user_id"]
    }, {"_id": 0})
    
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    
    lead_id = draft["lead_id"]
    
    # Get the lead
    lead = await db.leads.find_one({
        "lead_id": lead_id,
        "user_id": user["user_id"]
    }, {"_id": 0})
    
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    now = datetime.now(timezone.utc)
    
    # Calculate next follow-up date
    next_rec = calculate_suggested_followup_date(
        lead.get("situation"),
        is_after_contact=True,
        lead_temperature=lead.get("lead_temperature"),
        days_since_last_contact=_enrich_lead_response(lead).get("days_since_last_contact"),
        last_interaction=lead.get("last_interaction"),
        timeline=lead.get("timeline"),
    )
    next_date = next_rec["date"]
    
    # Update lead
    await db.leads.update_one(
        {"lead_id": lead_id},
        {"$set": {
            "last_contacted": now.isoformat(),
            "follow_up_date": next_date,
            "contact_status": "contacted",
            "last_sent_message": request.edited_message[:500] if request.edited_message else None,
            "updated_at": now.isoformat()
        },
        "$inc": {
            "follow_up_count": 1,
            "completed_followup_count": 1
        }}
    )
    
    # Update draft status
    await db.email_followup_drafts.update_one(
        {"draft_id": draft_id},
        {"$set": {
            "status": "completed",
            "completed_at": now.isoformat(),
            "message_type_used": request.message_type,
            "edited_message": request.edited_message
        }}
    )
    
    # Create follow-up record
    followup_record = {
        "followup_id": f"fu_{uuid.uuid4().hex[:12]}",
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "scheduled_for": lead.get("follow_up_date", now.strftime("%Y-%m-%d")),
        "completed_at": now.isoformat(),
        "status": "completed",
        "notes": f"Sent via {request.message_type} from follow-up page",
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    await db.follow_ups.insert_one(followup_record)
    
    # Track analytics
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_type": "followup_marked_sent",
        "user_id": user["user_id"],
        "lead_id": lead_id,
        "draft_id": draft_id,
        "message_type": request.message_type,
        "created_at": now.isoformat()
    })
    
    # Log activity
    await db.activity_logs.insert_one({
        "activity_id": f"act_{uuid.uuid4().hex[:12]}",
        "lead_id": lead_id,
        "user_id": user["user_id"],
        "activity_type": "followup_sent",
        "message_type": request.message_type,
        "message_preview": request.edited_message[:100] if request.edited_message else None,
        "created_at": now.isoformat()
    })
    
    # Mark FIS for recalculation
    await mark_fis_followup_change(user["user_id"])
    
    # Format next date for display
    next_date_obj = datetime.strptime(next_date, "%Y-%m-%d")
    next_date_formatted = next_date_obj.strftime("%B %d, %Y")
    
    return {
        "success": True,
        "message": "Follow-up marked as sent!",
        "next_followup_date": next_date,
        "next_followup_formatted": next_date_formatted,
        "lead_name": f"{lead.get('first_name', '')} {lead.get('last_name', '')}".strip()
    }


@api_router.post("/follow-up/{draft_id}/track")
async def track_follow_up_event(
    draft_id: str,
    event_type: str,
    user: dict = Depends(get_current_user)
):
    """Track user interactions on the follow-up page"""
    
    valid_events = [
        "message_edited",
        "copy_clicked",
        "open_email_clicked",
        "open_text_clicked",
        "format_switched"
    ]
    
    if event_type not in valid_events:
        raise HTTPException(status_code=400, detail="Invalid event type")
    
    # Get draft for lead_id
    draft = await db.email_followup_drafts.find_one({
        "draft_id": draft_id,
        "user_id": user["user_id"]
    }, {"_id": 0, "lead_id": 1})
    
    await db.analytics_events.insert_one({
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "event_type": f"followup_{event_type}",
        "user_id": user["user_id"],
        "lead_id": draft.get("lead_id") if draft else None,
        "draft_id": draft_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {"success": True}


# ============ ANALYTICS EVENTS ============

class AnalyticsEvent(BaseModel):
    event_type: str
    session_id: str
    page_url: Optional[str] = None
    referrer: Optional[str] = None
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    metadata: Optional[dict] = None


@api_router.post("/analytics/event")
async def track_analytics_event(event: AnalyticsEvent, request: Request):
    """Track an analytics event. Works for both logged-in and anonymous users."""
    from user_agents import parse as parse_ua

    user_id = None
    token = request.cookies.get("session_token")
    if token:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            user_id = payload.get("user_id")
        except Exception:
            pass

    # Parse device & browser from user-agent
    ua_string = request.headers.get("user-agent", "")
    ua = parse_ua(ua_string)
    if ua.is_mobile:
        device_type = "Mobile"
    elif ua.is_tablet:
        device_type = "Tablet"
    else:
        device_type = "Desktop"
    browser = ua.browser.family or "Unknown"

    # IP geolocation (best-effort, non-blocking)
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else None)
    if ip and "," in ip:
        ip = ip.split(",")[0].strip()
    city, state = None, None
    try:
        async with httpx.AsyncClient(timeout=2) as client:
            geo_resp = await client.get(f"http://ip-api.com/json/{ip}?fields=city,regionName,status")
            if geo_resp.status_code == 200:
                geo = geo_resp.json()
                if geo.get("status") == "success":
                    city = geo.get("city")
                    state = geo.get("regionName")
    except Exception:
        pass

    doc = {
        "event_type": event.event_type,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "user_id": user_id,
        "session_id": event.session_id,
        "page_url": event.page_url,
        "referrer": event.referrer,
        "utm_source": event.utm_source,
        "utm_medium": event.utm_medium,
        "utm_campaign": event.utm_campaign,
        "metadata": event.metadata,
        "ip": ip,
        "user_agent": ua_string,
        "device_type": device_type,
        "browser": browser,
        "city": city,
        "state": state,
    }
    await db.analytics_events.insert_one(doc)
    return {"ok": True}


@api_router.get("/analytics/events")
async def get_analytics_events(
    event_type: Optional[str] = None,
    days: int = 30,
    user: dict = Depends(get_current_user),
):
    """Admin endpoint: query analytics events."""
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    query = {"timestamp": {"$gte": since}}
    if event_type:
        query["event_type"] = event_type
    events = await db.analytics_events.find(query, {"_id": 0}).sort("timestamp", -1).to_list(500)
    pipeline = [
        {"$match": {"timestamp": {"$gte": since}}},
        {"$group": {"_id": "$event_type", "count": {"$sum": 1}}},
    ]
    summary_cursor = db.analytics_events.aggregate(pipeline)
    summary = {doc["_id"]: doc["count"] async for doc in summary_cursor}
    return {"events": events, "summary": summary, "total": len(events)}


@api_router.post("/analytics/send-report")
async def send_analytics_report_now(user: dict = Depends(get_current_user)):
    """Manually trigger the daily analytics email to the requesting admin."""
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    # Re-use summary logic inline to send to this specific user
    since = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    match = {"timestamp": {"$gte": since}}
    pipeline = [
        {"$match": match},
        {"$facet": {
            "page_views": [{"$match": {"event_type": "page_view"}}, {"$count": "n"}],
            "unique_sessions": [{"$match": {"event_type": "page_view"}}, {"$group": {"_id": "$session_id"}}, {"$count": "n"}],
            "start_trial_clicks": [
                {"$match": {"event_type": {"$in": ["start_trial", "button_click"]}, "metadata.label": {"$regex": "(?i)start.*trial"}}},
                {"$count": "n"},
            ],
            "signups": [{"$match": {"event_type": "signup"}}, {"$count": "n"}],
        }},
    ]
    result = await db.analytics_events.aggregate(pipeline).to_list(1)
    r = result[0] if result else {}
    total_pv = r.get("page_views", [{}])[0].get("n", 0)
    unique = r.get("unique_sessions", [{}])[0].get("n", 0)
    trials = r.get("start_trial_clicks", [{}])[0].get("n", 0)
    signups = r.get("signups", [{}])[0].get("n", 0)
    conv = round((signups / unique * 100), 2) if unique > 0 else 0
    pv_events = await db.analytics_events.find(
        {**match, "event_type": "page_view"},
        {"_id": 0, "referrer": 1, "utm_source": 1, "utm_medium": 1, "session_id": 1},
    ).to_list(5000)
    source_sessions = {}
    for ev in pv_events:
        sid = ev.get("session_id")
        if sid not in source_sessions:
            source_sessions[sid] = _classify_source(ev.get("referrer"), ev.get("utm_source"), ev.get("utm_medium"))
    traffic_sources = {"Direct": 0, "Organic": 0, "Social": 0, "Referral": 0}
    for src in source_sessions.values():
        traffic_sources[src] = traffic_sources.get(src, 0) + 1
    # Device, browser, location
    agg = {
        "devices": [{"$match": {**match, "event_type": "page_view", "device_type": {"$ne": None}}}, {"$group": {"_id": "$device_type", "count": {"$sum": 1}}}],
        "browsers": [{"$match": {**match, "event_type": "page_view", "browser": {"$ne": None}}}, {"$group": {"_id": "$browser", "count": {"$sum": 1}}}, {"$sort": {"count": -1}}, {"$limit": 5}],
        "locations": [{"$match": {**match, "event_type": "page_view", "state": {"$ne": None}}}, {"$group": {"_id": {"city": "$city", "state": "$state"}, "count": {"$sum": 1}}}, {"$sort": {"count": -1}}, {"$limit": 5}],
    }
    devices = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg["devices"])}
    browsers = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg["browsers"])}
    locations = [{"location": f"{d['_id'].get('city','')}, {d['_id'].get('state','')}" if d["_id"].get("city") else d["_id"].get("state",""), "count": d["count"]} async for d in db.analytics_events.aggregate(agg["locations"])]
    data = {
        "total_page_views": total_pv, "unique_visitors": unique,
        "start_trial_clicks": trials, "signups": signups,
        "conversion_rate": conv, "traffic_sources": traffic_sources,
        "devices": devices, "browsers": browsers, "locations": locations,
    }
    html = generate_analytics_email_html(data)
    try:
        params = {
            "from": f"NudgeLead <{SENDER_EMAIL}>",
            "to": [user["email"]],
            "subject": "Daily NudgeLead Analytics Report",
            "html": html,
        }
        await asyncio.to_thread(resend.Emails.send, params)
        return {"message": f"Analytics report sent to {user['email']}"}
    except Exception as e:
        logger.error(f"Manual analytics email failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to send email")


ORGANIC_DOMAINS = {"google", "bing", "yahoo", "duckduckgo", "baidu", "yandex", "ecosia"}
SOCIAL_DOMAINS = {"facebook", "instagram", "twitter", "linkedin", "tiktok", "youtube", "pinterest", "reddit", "t.co", "fb.com"}


def _classify_source(referrer: str = None, utm_source: str = None, utm_medium: str = None) -> str:
    """Classify a traffic source into Direct / Organic / Social / Referral."""
    if utm_medium:
        m = utm_medium.lower()
        if m in ("organic", "seo"):
            return "Organic"
        if m in ("social", "social-media"):
            return "Social"
    if utm_source:
        s = utm_source.lower()
        if any(d in s for d in ORGANIC_DOMAINS):
            return "Organic"
        if any(d in s for d in SOCIAL_DOMAINS):
            return "Social"
        return "Referral"
    if not referrer:
        return "Direct"
    r = referrer.lower()
    if any(d in r for d in ORGANIC_DOMAINS):
        return "Organic"
    if any(d in r for d in SOCIAL_DOMAINS):
        return "Social"
    # Self-referral = Direct
    if "nudgelead" in r:
        return "Direct"
    return "Referral"


@api_router.get("/analytics/summary")
async def get_analytics_summary(
    days: int = 1,
    user: dict = Depends(get_current_user),
):
    """Daily analytics summary: visitors, signups, conversions, traffic sources."""
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")

    since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    match = {"timestamp": {"$gte": since}}

    # ── Core metrics via aggregation ──
    pipeline = [
        {"$match": match},
        {"$facet": {
            "total_events": [{"$count": "n"}],
            "page_views": [
                {"$match": {"event_type": "page_view"}},
                {"$count": "n"},
            ],
            "unique_sessions": [
                {"$match": {"event_type": "page_view"}},
                {"$group": {"_id": "$session_id"}},
                {"$count": "n"},
            ],
            "start_trial_clicks": [
                {"$match": {"event_type": {"$in": ["start_trial", "button_click"]},
                             "metadata.label": {"$regex": "(?i)start.*trial"}}},
                {"$count": "n"},
            ],
            "signups": [
                {"$match": {"event_type": "signup"}},
                {"$count": "n"},
            ],
            "by_type": [
                {"$group": {"_id": "$event_type", "count": {"$sum": 1}}},
            ],
        }},
    ]

    result = await db.analytics_events.aggregate(pipeline).to_list(1)
    r = result[0] if result else {}

    total_visitors = r.get("page_views", [{}])[0].get("n", 0)
    unique_visitors = r.get("unique_sessions", [{}])[0].get("n", 0)
    start_trial_clicks = r.get("start_trial_clicks", [{}])[0].get("n", 0)
    signups = r.get("signups", [{}])[0].get("n", 0)
    conversion_rate = round((signups / unique_visitors * 100), 2) if unique_visitors > 0 else 0
    by_type = {doc["_id"]: doc["count"] for doc in r.get("by_type", [])}

    # ── Traffic sources ──
    pv_events = await db.analytics_events.find(
        {**match, "event_type": "page_view"},
        {"_id": 0, "referrer": 1, "utm_source": 1, "utm_medium": 1, "session_id": 1},
    ).to_list(5000)

    source_sessions = {}
    for ev in pv_events:
        sid = ev.get("session_id")
        if sid in source_sessions:
            continue
        source_sessions[sid] = _classify_source(
            ev.get("referrer"), ev.get("utm_source"), ev.get("utm_medium")
        )

    traffic_sources = {"Direct": 0, "Organic": 0, "Social": 0, "Referral": 0}
    for src in source_sessions.values():
        traffic_sources[src] = traffic_sources.get(src, 0) + 1

    # ── Device, Browser, Location breakdowns ──
    agg_pipelines = {
        "devices": [
            {"$match": {**match, "event_type": "page_view", "device_type": {"$ne": None}}},
            {"$group": {"_id": "$device_type", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
        ],
        "browsers": [
            {"$match": {**match, "event_type": "page_view", "browser": {"$ne": None}}},
            {"$group": {"_id": "$browser", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 10},
        ],
        "locations": [
            {"$match": {**match, "event_type": "page_view", "state": {"$ne": None}}},
            {"$group": {"_id": {"city": "$city", "state": "$state"}, "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 10},
        ],
    }
    devices = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg_pipelines["devices"])}
    browsers = {doc["_id"]: doc["count"] async for doc in db.analytics_events.aggregate(agg_pipelines["browsers"])}
    locations_raw = await db.analytics_events.aggregate(agg_pipelines["locations"]).to_list(10)
    locations = []
    for doc in locations_raw:
        city = doc["_id"].get("city") or ""
        state = doc["_id"].get("state") or ""
        label = f"{city}, {state}" if city else state
        locations.append({"location": label, "count": doc["count"]})

    # ── Daily breakdown (last N days) ──
    daily_pipeline = [
        {"$match": match},
        {"$addFields": {"day": {"$substr": ["$timestamp", 0, 10]}}},
        {"$group": {
            "_id": {"day": "$day", "event_type": "$event_type"},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id.day": 1}},
    ]
    daily_raw = await db.analytics_events.aggregate(daily_pipeline).to_list(500)
    daily = {}
    for doc in daily_raw:
        day = doc["_id"]["day"]
        if day not in daily:
            daily[day] = {}
        daily[day][doc["_id"]["event_type"]] = doc["count"]

    return {
        "period_days": days,
        "total_page_views": total_visitors,
        "unique_visitors": unique_visitors,
        "start_trial_clicks": start_trial_clicks,
        "signups": signups,
        "conversion_rate": conversion_rate,
        "events_by_type": by_type,
        "traffic_sources": traffic_sources,
        "devices": devices,
        "browsers": browsers,
        "locations": locations,
        "daily_breakdown": daily,
    }


# Include the router in the main app
app.include_router(api_router)

# ============ ADMIN ROUTER SETUP ============
from routes.admin import router as admin_router, init_admin_router

# Initialize admin router with database and auth dependency
init_admin_router(db, get_current_user)

# Include admin router under /api prefix
app.include_router(admin_router, prefix="/api")

# ============ STRIPE ROUTER SETUP ============
from routes.stripe import router as stripe_router, set_db as set_stripe_db
import stripe

# Initialize stripe router with database
set_stripe_db(db)

# Include stripe router under /api prefix
app.include_router(stripe_router, prefix="/api")

# Stripe Webhook Signing Secret (set this from Stripe Dashboard)
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET")
logger.info(f"STRIPE_WEBHOOK_SECRET configured: {bool(STRIPE_WEBHOOK_SECRET)}")

# Webhook endpoint for Stripe subscription events
@app.post("/api/webhook/stripe")
async def stripe_webhook(request: Request):
    """
    Handle Stripe webhook events for subscription lifecycle.
    Events handled:
    - checkout.session.completed: Subscription created after checkout
    - customer.subscription.created: New subscription started
    - customer.subscription.updated: Subscription changed (trial end, plan change)
    - customer.subscription.deleted: Subscription canceled/ended
    - invoice.payment_succeeded: Successful payment
    - invoice.payment_failed: Failed payment
    """
    logger.info("=== STRIPE WEBHOOK RECEIVED ===")
    
    stripe.api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe.api_key:
        logger.error("STRIPE_API_KEY not configured!")
        return {"status": "error", "message": "Stripe not configured"}
    
    payload = await request.body()
    sig_header = request.headers.get("Stripe-Signature")
    
    logger.info(f"Webhook signature present: {bool(sig_header)}")
    logger.info(f"Webhook secret configured: {bool(STRIPE_WEBHOOK_SECRET)}")
    
    try:
        # Verify webhook signature if secret is configured
        if STRIPE_WEBHOOK_SECRET:
            event = stripe.Webhook.construct_event(
                payload, sig_header, STRIPE_WEBHOOK_SECRET
            )
            logger.info("Webhook signature verified successfully")
        else:
            # For development without webhook secret
            logger.warning("No webhook secret configured - skipping signature verification")
            event = stripe.Event.construct_from(
                json.loads(payload), stripe.api_key
            )
    except ValueError as e:
        logger.error(f"Invalid webhook payload: {e}")
        return {"status": "error", "message": "Invalid payload"}
    except stripe.error.SignatureVerificationError as e:
        logger.error(f"Invalid webhook signature: {e}")
        logger.error(f"Signature header: {sig_header[:50]}..." if sig_header else "No signature")
        return {"status": "error", "message": "Invalid signature"}
    
    event_type = event["type"]
    data = event["data"]["object"]
    
    logger.info(f"Stripe webhook received: {event_type}")
    
    now = datetime.now(timezone.utc)
    
    # ============ CHECKOUT SESSION COMPLETED ============
    if event_type == "checkout.session.completed":
        session_id = data["id"]
        customer_id = data.get("customer")
        subscription_id = data.get("subscription")
        metadata = data.get("metadata", {})
        user_id = metadata.get("user_id")
        
        logger.info(f"Checkout completed: session={session_id}, subscription={subscription_id}, user={user_id}")
        
        if subscription_id and user_id:
            # Get subscription details from Stripe
            subscription = stripe.Subscription.retrieve(subscription_id)
            
            trial_end = None
            if subscription.trial_end:
                trial_end = datetime.fromtimestamp(subscription.trial_end, tz=timezone.utc).isoformat()
            
            current_period_end = datetime.fromtimestamp(
                subscription.current_period_end, tz=timezone.utc
            ).isoformat()
            
            # Create/update subscription record
            await db.subscriptions.update_one(
                {"user_id": user_id},
                {"$set": {
                    "user_id": user_id,
                    "stripe_subscription_id": subscription_id,
                    "stripe_customer_id": customer_id,
                    "status": subscription.status,  # 'trialing' or 'active'
                    "trial_ends_at": trial_end,
                    "current_period_end": current_period_end,
                    "cancel_at_period_end": subscription.cancel_at_period_end,
                    "plan_id": "monthly",
                    "created_at": now.isoformat(),
                    "updated_at": now.isoformat()
                }},
                upsert=True
            )
            
            # Activate user account
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "subscription_status": subscription.status,
                    "stripe_customer_id": customer_id,
                    "stripe_subscription_id": subscription_id,
                    "trial_ends_at": trial_end,
                    "updated_at": now.isoformat()
                }}
            )
            
            # Update transaction
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {
                    "status": "completed",
                    "stripe_subscription_id": subscription_id,
                    "updated_at": now.isoformat()
                }}
            )
            
            logger.info(f"Account activated for user {user_id} with subscription {subscription_id}")
            
            # Send welcome email to the new user
            try:
                user = await db.users.find_one({"user_id": user_id})
                if user:
                    user_email = user.get("email")
                    user_name = user.get("name", "")
                    welcome_result = await send_welcome_email(user_email, user_name)
                    logger.info(f"Welcome email result for {user_email}: {welcome_result}")
            except Exception as e:
                logger.error(f"Failed to send welcome email for user {user_id}: {e}")
    
    # ============ SUBSCRIPTION UPDATED ============
    elif event_type == "customer.subscription.updated":
        subscription_id = data["id"]
        status = data["status"]
        cancel_at_period_end = data.get("cancel_at_period_end", False)
        
        trial_end = None
        if data.get("trial_end"):
            trial_end = datetime.fromtimestamp(data["trial_end"], tz=timezone.utc).isoformat()
        
        current_period_end = datetime.fromtimestamp(
            data["current_period_end"], tz=timezone.utc
        ).isoformat()
        
        # Find subscription by stripe_subscription_id
        subscription = await db.subscriptions.find_one({"stripe_subscription_id": subscription_id})
        
        if subscription:
            user_id = subscription["user_id"]
            
            await db.subscriptions.update_one(
                {"stripe_subscription_id": subscription_id},
                {"$set": {
                    "status": status,
                    "trial_ends_at": trial_end,
                    "current_period_end": current_period_end,
                    "cancel_at_period_end": cancel_at_period_end,
                    "updated_at": now.isoformat()
                }}
            )
            
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "subscription_status": status,
                    "subscription_cancel_at_period_end": cancel_at_period_end,
                    "updated_at": now.isoformat()
                }}
            )
            
            logger.info(f"Subscription updated for user {user_id}: status={status}")
    
    # ============ SUBSCRIPTION DELETED/CANCELED ============
    elif event_type == "customer.subscription.deleted":
        subscription_id = data["id"]
        
        subscription = await db.subscriptions.find_one({"stripe_subscription_id": subscription_id})
        
        if subscription:
            user_id = subscription["user_id"]
            
            await db.subscriptions.update_one(
                {"stripe_subscription_id": subscription_id},
                {"$set": {
                    "status": "canceled",
                    "canceled_at": now.isoformat(),
                    "updated_at": now.isoformat()
                }}
            )
            
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "subscription_status": "canceled",
                    "updated_at": now.isoformat()
                }}
            )
            
            logger.info(f"Subscription canceled for user {user_id}")
    
    # ============ INVOICE PAYMENT FAILED ============
    elif event_type == "invoice.payment_failed":
        subscription_id = data.get("subscription")
        
        if subscription_id:
            subscription = await db.subscriptions.find_one({"stripe_subscription_id": subscription_id})
            
            if subscription:
                user_id = subscription["user_id"]
                
                await db.subscriptions.update_one(
                    {"stripe_subscription_id": subscription_id},
                    {"$set": {
                        "status": "past_due",
                        "payment_failed_at": now.isoformat(),
                        "updated_at": now.isoformat()
                    }}
                )
                
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {"subscription_status": "past_due"}}
                )
                
                logger.warning(f"Payment failed for user {user_id}")
    
    # ============ INVOICE PAYMENT SUCCEEDED ============
    elif event_type == "invoice.payment_succeeded":
        subscription_id = data.get("subscription")
        
        if subscription_id:
            subscription = await db.subscriptions.find_one({"stripe_subscription_id": subscription_id})
            
            if subscription and subscription.get("status") == "past_due":
                user_id = subscription["user_id"]
                
                await db.subscriptions.update_one(
                    {"stripe_subscription_id": subscription_id},
                    {"$set": {
                        "status": "active",
                        "updated_at": now.isoformat()
                    }}
                )
                
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {"subscription_status": "active"}}
                )
                
                logger.info(f"Payment recovered for user {user_id}")
    
    logger.info(f"Webhook {event_type} processed successfully")
    return {"received": True, "event_type": event_type}


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ FOLLOW-UP REMINDER JOB ============

ONESIGNAL_APP_ID = os.environ.get("ONESIGNAL_APP_ID", "")
ONESIGNAL_REST_API_KEY = os.environ.get("ONESIGNAL_REST_API_KEY", "")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "https://nudgelead.com")
TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM = os.environ.get("TWILIO_FROM_NUMBER", "")

async def send_onesignal_push(external_user_id: str, title: str, message: str, url: str):
    """Send a push notification to a specific user via OneSignal REST API."""
    if not ONESIGNAL_APP_ID or not ONESIGNAL_REST_API_KEY:
        logger.warning("ONESIGNAL keys not configured, skipping push")
        return False
    try:
        async with httpx.AsyncClient(timeout=15) as client_http:
            resp = await client_http.post(
                "https://api.onesignal.com/notifications",
                headers={
                    "Authorization": f"Key {ONESIGNAL_REST_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "app_id": ONESIGNAL_APP_ID,
                    "include_aliases": {"external_id": [external_user_id]},
                    "target_channel": "push",
                    "headings": {"en": title},
                    "contents": {"en": message},
                    "url": url,
                },
            )
            if resp.status_code in (200, 201):
                logger.info(f"PUSH sent to {external_user_id}: {title}")
                return True
            else:
                logger.warning(f"PUSH failed ({resp.status_code}): {resp.text}")
                return False
    except Exception as e:
        logger.error(f"PUSH error for {external_user_id}: {e}")
        return False


async def send_twilio_sms(to_number: str, body: str, retry: bool = True) -> bool:
    """Send an SMS via Twilio REST API. Retries once on failure."""
    if not TWILIO_SID or not TWILIO_TOKEN or not TWILIO_FROM:
        logger.warning("TWILIO keys not configured, skipping SMS")
        return False
    url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json"
    try:
        async with httpx.AsyncClient(timeout=15) as client_http:
            resp = await client_http.post(
                url,
                auth=(TWILIO_SID, TWILIO_TOKEN),
                data={"From": TWILIO_FROM, "To": to_number, "Body": body},
            )
            if resp.status_code in (200, 201):
                logger.info(f"SMS sent to {to_number[:6]}***: {body[:50]}")
                return True
            else:
                logger.warning(f"SMS failed ({resp.status_code}): {resp.text[:200]}")
                if retry:
                    return await send_twilio_sms(to_number, body, retry=False)
                return False
    except Exception as e:
        logger.error(f"SMS error to {to_number[:6]}***: {e}")
        if retry:
            return await send_twilio_sms(to_number, body, retry=False)
        return False


async def _sms_count_today(user_id: str) -> int:
    """Count SMS messages sent to a user today."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return await db.notification_log.count_documents(
        {"user_id": user_id, "channel": "sms", "date": today}
    )


async def send_sms_reminder_if_eligible(user_id: str, at_risk_count: int):
    """Send SMS reminder if user opted in, has a phone, and is under daily limit (2)."""
    if at_risk_count <= 0:
        return
    user = await db.users.find_one(
        {"user_id": user_id},
        {"_id": 0, "sms_opt_in": 1, "phone_number": 1, "name": 1},
    )
    if not user or not user.get("sms_opt_in") or not user.get("phone_number"):
        return

    sms_today = await _sms_count_today(user_id)
    if sms_today >= 2:
        return

    first_name = (user.get("name") or "").split()[0]
    if first_name:
        body = f"{first_name}, you have {at_risk_count} lead{'s' if at_risk_count != 1 else ''} at risk. Takes 3 minutes to follow up. Open NudgeLead now."
    else:
        body = f"You have {at_risk_count} lead{'s' if at_risk_count != 1 else ''} at risk. It takes 3 minutes to follow up. Open NudgeLead now."

    # Normalize phone number
    phone = user["phone_number"]
    digits = "".join(c for c in phone if c.isdigit())
    if not digits.startswith("1"):
        digits = "1" + digits
    to_number = f"+{digits}"

    success = await send_twilio_sms(to_number, body)
    if success:
        await db.notification_log.insert_one({
            "user_id": user_id,
            "type": "sms_at_risk_reminder",
            "channel": "sms",
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "lead_count": at_risk_count,
            "sent_at": datetime.now(timezone.utc).isoformat(),
        })


async def run_follow_up_reminder_job():
    """Hourly job: find overdue leads and send push reminders (no dupes in 24h)."""
    logger.info("=== Follow-Up Reminder Job: START ===")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    twenty_four_hours_ago = datetime.now(timezone.utc) - timedelta(hours=24)

    # Get all leads with follow_up_date in the past (overdue / at-risk), excluding demo leads
    overdue_leads = await db.leads.find(
        {
            "follow_up_date": {"$lt": today, "$ne": None},
            "is_demo_lead": {"$ne": True},
        },
        {"_id": 0, "lead_id": 1, "user_id": 1, "first_name": 1, "last_name": 1},
    ).to_list(5000)

    if not overdue_leads:
        logger.info("=== Follow-Up Reminder Job: No overdue leads ===")
        return

    # Group leads by user
    user_leads = {}
    for lead in overdue_leads:
        uid = lead["user_id"]
        user_leads.setdefault(uid, []).append(lead)

    sent_count = 0
    for user_id, leads in user_leads.items():
        count = len(leads)

        # Always try SMS regardless of push dedup
        await send_sms_reminder_if_eligible(user_id, count)

        # Check if we already sent a push to this user in the last 24 hours
        recent = await db.notification_log.find_one(
            {
                "user_id": user_id,
                "type": "follow_up_reminder",
                "sent_at": {"$gte": twenty_four_hours_ago.isoformat()},
            },
            {"_id": 0},
        )
        if recent:
            continue

        message = (
            f"You have {count} lead{'s' if count > 1 else ''} that need{'s' if count == 1 else ''} a follow-up."
        )
        deep_link = f"{FRONTEND_URL}/app/leads?filter=needs_follow_up"

        success = await send_onesignal_push(
            external_user_id=user_id,
            title="Follow-Up Reminder",
            message=message,
            url=deep_link,
        )

        if success:
            await db.notification_log.insert_one(
                {
                    "user_id": user_id,
                    "type": "follow_up_reminder",
                    "lead_count": count,
                    "sent_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            sent_count += 1

    logger.info(f"=== Follow-Up Reminder Job: DONE — sent {sent_count} notifications ===")


async def run_daily_nudge_job():
    """Runs every 15 min. Sends morning (9 AM) and evening (6 PM) nudges in each user's local timezone."""
    now_utc = datetime.now(timezone.utc)
    today_str = now_utc.strftime("%Y-%m-%d")

    # Fetch all users with a timezone
    users = await db.users.find(
        {"timezone": {"$exists": True, "$ne": None}},
        {"_id": 0, "user_id": 1, "timezone": 1},
    ).to_list(10000)

    if not users:
        return

    sent = 0
    for user in users:
        user_id = user["user_id"]
        tz_name = user.get("timezone", "America/Denver")
        try:
            tz = pytz.timezone(tz_name)
        except Exception:
            tz = pytz.timezone("America/Denver")

        local_now = now_utc.astimezone(tz)
        local_hour = local_now.hour
        local_minute = local_now.minute

        # Determine which nudge window we're in (15-min window)
        nudge_type = None
        title = ""
        if local_hour == 9 and local_minute < 15:
            nudge_type = "daily_morning_nudge"
            title = "Daily Nudge"
        elif local_hour == 18 and local_minute < 15:
            nudge_type = "daily_evening_nudge"
            title = "Reminder"
        else:
            continue

        # Check if already sent this nudge type today for this user
        already_sent = await db.notification_log.find_one(
            {"user_id": user_id, "type": nudge_type, "date": today_str},
            {"_id": 0},
        )
        if already_sent:
            continue

        # Count overdue leads for this user
        overdue_count = await db.leads.count_documents(
            {
                "user_id": user_id,
                "follow_up_date": {"$lte": today_str, "$ne": None},
                "is_demo_lead": {"$ne": True},
            }
        )
        if overdue_count == 0:
            continue

        if nudge_type == "daily_morning_nudge":
            message = f"You have {overdue_count} lead{'s' if overdue_count > 1 else ''} to follow up with today."
        else:
            message = f"You still have {overdue_count} lead{'s' if overdue_count > 1 else ''} waiting for follow-up."

        deep_link = f"{FRONTEND_URL}/app/leads?filter=needs_follow_up"

        success = await send_onesignal_push(
            external_user_id=user_id,
            title=title,
            message=message,
            url=deep_link,
        )

        if success:
            await db.notification_log.insert_one(
                {
                    "user_id": user_id,
                    "type": nudge_type,
                    "date": today_str,
                    "lead_count": overdue_count,
                    "sent_at": now_utc.isoformat(),
                }
            )
            sent += 1

        # Also send SMS if eligible
        await send_sms_reminder_if_eligible(user_id, overdue_count)

    if sent:
        logger.info(f"=== Daily Nudge Job: sent {sent} notifications ===")


# ============ SCHEDULER SETUP ============

@app.on_event("startup")
async def start_scheduler():
    """Start the background scheduler on app startup"""
    # Schedule daily email job at 7:00 AM America/Denver (MST/MDT with automatic DST)
    scheduler.add_job(
        run_daily_email_job,
        CronTrigger(hour=7, minute=0, timezone="America/Denver"),
        id="daily_email_summary",
        name="Daily Follow-Up Email Summary",
        replace_existing=True
    )
    
    # Hourly follow-up reminder push notifications
    from apscheduler.triggers.interval import IntervalTrigger
    scheduler.add_job(
        run_follow_up_reminder_job,
        IntervalTrigger(hours=1),
        id="follow_up_reminder",
        name="Hourly Follow-Up Reminder Push",
        replace_existing=True
    )
    
    # Daily nudge job – runs every 15 min, sends 9 AM / 6 PM nudges per user timezone
    scheduler.add_job(
        run_daily_nudge_job,
        IntervalTrigger(minutes=15),
        id="daily_nudge",
        name="Daily Nudge (Morning & Evening)",
        replace_existing=True
    )

    scheduler.add_job(
        send_daily_analytics_email,
        CronTrigger(hour=8, minute=0, timezone="America/Denver"),
        id="daily_analytics_email",
        name="Daily Analytics Email",
        replace_existing=True
    )
    
    # NOTE: Daily FIS recalculation job removed - now using lazy evaluation
    
    scheduler.start()
    
    email_job = scheduler.get_job("daily_email_summary")
    reminder_job = scheduler.get_job("follow_up_reminder")
    nudge_job = scheduler.get_job("daily_nudge")
    analytics_job = scheduler.get_job("daily_analytics_email")
    logger.info(f"=== SCHEDULER STARTED ===")
    logger.info(f"=== Daily email job: 7:00 AM America/Denver | Next: {email_job.next_run_time if email_job else 'N/A'} ===")
    logger.info(f"=== Hourly reminder job: Every 1h | Next: {reminder_job.next_run_time if reminder_job else 'N/A'} ===")
    logger.info(f"=== Daily nudge job: Every 15m | Next: {nudge_job.next_run_time if nudge_job else 'N/A'} ===")
    logger.info(f"=== Analytics email job: 8:00 AM America/Denver | Next: {analytics_job.next_run_time if analytics_job else 'N/A'} ===")

@app.on_event("shutdown")
async def shutdown_scheduler():
    """Shutdown scheduler and database on app shutdown"""
    scheduler.shutdown(wait=False)
    logger.info("=== SCHEDULER STOPPED ===")
    client.close()
