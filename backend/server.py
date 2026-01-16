from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'nudgelead-secret-key-2024')
JWT_ALGORITHM = "HS256"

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

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    signature: Optional[str] = None
    gmail_connected: bool = False

class LeadBase(BaseModel):
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    status: str = "New"  # New, Nurturing, Active, Closed
    follow_up_date: Optional[str] = None
    last_contacted: Optional[str] = None
    tags: List[str] = []

class LeadCreate(LeadBase):
    pass

class LeadUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None
    follow_up_date: Optional[str] = None
    last_contacted: Optional[str] = None
    tags: Optional[List[str]] = None

class LeadResponse(LeadBase):
    lead_id: str
    user_id: str
    created_at: str

class AIFollowUpRequest(BaseModel):
    lead_id: str
    tone: str = "email"  # email or sms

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

async def get_current_user(request: Request) -> dict:
    # Check cookie first
    session_token = request.cookies.get("session_token")
    
    # Then check Authorization header
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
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
            raise HTTPException(status_code=401, detail="Session expired")
        
        user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    
    # Try JWT token
    try:
        payload = jwt.decode(session_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"user_id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============ AUTH ROUTES ============

@api_router.post("/auth/register", response_model=UserResponse)
async def register(user: UserCreate, response: Response):
    # Check if email exists
    existing = await db.users.find_one({"email": user.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": user.email,
        "name": user.name,
        "password_hash": hash_password(user.password),
        "picture": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Create session token (JWT)
    token = create_jwt_token(user_id)
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return UserResponse(user_id=user_id, email=user.email, name=user.name)

@api_router.post("/auth/login", response_model=UserResponse)
async def login(user: UserLogin, response: Response):
    user_doc = await db.users.find_one({"email": user.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if "password_hash" not in user_doc:
        raise HTTPException(status_code=401, detail="Please use Google login for this account")
    
    if not verify_password(user.password, user_doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_jwt_token(user_doc["user_id"])
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return UserResponse(
        user_id=user_doc["user_id"],
        email=user_doc["email"],
        name=user_doc["name"],
        picture=user_doc.get("picture")
    )

@api_router.post("/auth/session")
async def process_google_session(request: Request, response: Response):
    """Process Google OAuth session_id from Emergent Auth"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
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
        # Update user info
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
    
    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user_id": user_id,
        "email": email,
        "name": name,
        "picture": picture
    }

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        picture=user.get("picture")
    )

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out"}

# ============ LEAD ROUTES ============

@api_router.post("/leads", response_model=LeadResponse)
async def create_lead(lead: LeadCreate, user: dict = Depends(get_current_user)):
    lead_id = f"lead_{uuid.uuid4().hex[:12]}"
    lead_doc = {
        "lead_id": lead_id,
        "user_id": user["user_id"],
        **lead.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.leads.insert_one(lead_doc)
    return LeadResponse(**{k: v for k, v in lead_doc.items() if k != "_id"})

@api_router.get("/leads", response_model=List[LeadResponse])
async def get_leads(
    status: Optional[str] = None,
    tag: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {"user_id": user["user_id"]}
    if status:
        query["status"] = status
    if tag:
        query["tags"] = tag
    
    leads = await db.leads.find(query, {"_id": 0}).to_list(1000)
    return [LeadResponse(**lead) for lead in leads]

@api_router.get("/leads/dashboard")
async def get_dashboard_leads(user: dict = Depends(get_current_user)):
    """Get leads organized by follow-up urgency for dashboard"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    all_leads = await db.leads.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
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
    return LeadResponse(**lead)

@api_router.put("/leads/{lead_id}", response_model=LeadResponse)
async def update_lead(lead_id: str, lead_update: LeadUpdate, user: dict = Depends(get_current_user)):
    existing = await db.leads.find_one(
        {"lead_id": lead_id, "user_id": user["user_id"]},
        {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    update_data = {k: v for k, v in lead_update.model_dump().items() if v is not None}
    if update_data:
        await db.leads.update_one(
            {"lead_id": lead_id},
            {"$set": update_data}
        )
    
    updated = await db.leads.find_one({"lead_id": lead_id}, {"_id": 0})
    return LeadResponse(**updated)

@api_router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    result = await db.leads.delete_one(
        {"lead_id": lead_id, "user_id": user["user_id"]}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"message": "Lead deleted"}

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
    tone = "email" if request.tone == "email" else "text message (SMS)"
    
    # Import and use OpenAI via emergentintegrations
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    system_message = """You are an AI assistant for real estate agents. Your job is to help them write follow-up messages to their leads.

Guidelines:
- Use a friendly, professional real estate tone
- Messages should feel human, not salesy
- Keep messages concise but warm
- Reference specific context when available
- Types of follow-ups: Light check-in, Timing-based follow-up, Value-add message

You will respond in JSON format with two fields:
- "reason": A brief explanation of WHY this is a good time to follow up (1-2 sentences)
- "message": The actual follow-up message to send

Do NOT include any markdown formatting or code blocks in your response. Just return valid JSON."""

    prompt = f"""Generate a follow-up {tone} for this real estate lead:

Lead Name: {lead_name}
Status: {status}
Days Since Last Contact: {days_since if days_since else 'Never contacted'}
Notes: {notes}

Create a personalized, human-sounding follow-up message. Return ONLY valid JSON in this format:
{{"reason": "Brief explanation of why to follow up now", "message": "The actual follow-up message"}}"""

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

# ============ HEALTH CHECK ============

@api_router.get("/")
async def root():
    return {"message": "NudgeLead API", "status": "healthy"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
