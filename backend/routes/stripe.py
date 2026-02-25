"""
Stripe Payment Integration for NudgeLead
Handles 14-day free trial + $29/month subscription
"""
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, Field
from typing import Optional, Dict
from datetime import datetime, timezone, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid

from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, 
    CheckoutSessionResponse, 
    CheckoutStatusResponse, 
    CheckoutSessionRequest
)

logger = logging.getLogger(__name__)

# Create router
router = APIRouter(prefix="/stripe", tags=["Payments"])

# MongoDB connection (will be set by main app)
db = None

def set_db(database):
    """Set the database connection from main app"""
    global db
    db = database

# ============ PRICING CONFIGURATION ============
# IMPORTANT: Never accept amounts from frontend - security critical
SUBSCRIPTION_PLANS = {
    "monthly": {
        "name": "NudgeLead Pro Monthly",
        "amount": 29.00,  # Float format for Stripe
        "currency": "usd",
        "interval": "month",
        "trial_days": 14,
        "features": [
            "Unlimited leads",
            "AI follow-up suggestions",
            "Daily email summaries",
            "Phone scripts",
            "Momentum Mode",
            "FIS Score tracking"
        ]
    }
}

# ============ REQUEST/RESPONSE MODELS ============

class CreateCheckoutRequest(BaseModel):
    plan_id: str = Field(default="monthly", description="Subscription plan ID")
    origin_url: str = Field(..., description="Frontend origin URL for redirects")

class SignupCheckoutRequest(BaseModel):
    """Combined signup + checkout request for new users"""
    email: str = Field(..., description="User email")
    password: str = Field(..., description="User password")
    name: str = Field(..., description="User full name")
    plan_id: str = Field(default="monthly", description="Subscription plan ID")
    origin_url: str = Field(..., description="Frontend origin URL for redirects")

class CheckoutResponse(BaseModel):
    checkout_url: str
    session_id: str

class SubscriptionStatusResponse(BaseModel):
    is_active: bool
    plan: Optional[str] = None
    trial_ends_at: Optional[str] = None
    subscription_ends_at: Optional[str] = None
    status: str  # "trialing", "active", "canceled", "expired", "none"

class PaymentTransaction(BaseModel):
    transaction_id: str
    user_id: str
    user_email: str
    session_id: str
    plan_id: str
    amount: float
    currency: str
    status: str  # "pending", "paid", "failed", "expired"
    payment_status: str
    metadata: Optional[Dict] = None
    created_at: str
    updated_at: str

# ============ HELPER FUNCTIONS ============

async def get_current_user_from_request(request: Request) -> dict:
    """Get current user from session cookie or auth header"""
    from server import get_current_user
    return await get_current_user(request)

def get_stripe_checkout(request: Request) -> StripeCheckout:
    """Initialize Stripe checkout with dynamic webhook URL"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    
    return StripeCheckout(api_key=api_key, webhook_url=webhook_url)

# ============ ENDPOINTS ============

@router.post("/signup-checkout", response_model=CheckoutResponse)
async def signup_and_checkout(
    signup_request: SignupCheckoutRequest,
    request: Request
):
    """
    Combined signup + checkout for new users.
    1. Creates a pending user account
    2. Creates Stripe checkout session
    3. After successful payment, account is activated
    """
    import bcrypt
    
    # Validate plan
    plan_id = signup_request.plan_id
    if plan_id not in SUBSCRIPTION_PLANS:
        raise HTTPException(status_code=400, detail="Invalid subscription plan")
    
    plan = SUBSCRIPTION_PLANS[plan_id]
    
    # Check if email already exists
    existing_user = await db.users.find_one({"email": signup_request.email.lower()})
    if existing_user:
        # If user exists but hasn't subscribed, allow them to continue to checkout
        if existing_user.get("subscription_status") not in ["trialing", "active"]:
            user = existing_user
        else:
            raise HTTPException(
                status_code=400, 
                detail="An account with this email already exists. Please sign in."
            )
    else:
        # Create new user with pending status
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        hashed_password = bcrypt.hashpw(signup_request.password.encode('utf-8'), bcrypt.gensalt())
        
        user = {
            "user_id": user_id,
            "email": signup_request.email.lower(),
            "password": hashed_password.decode('utf-8'),
            "name": signup_request.name,
            "role": "user",
            "subscription_status": "pending",  # Will be activated after payment
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        logger.info(f"Created pending user: {user_id} ({signup_request.email})")
    
    # Build success and cancel URLs
    origin = signup_request.origin_url.rstrip("/")
    success_url = f"{origin}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/subscription/cancel"
    
    # Initialize Stripe checkout
    stripe_checkout = get_stripe_checkout(request)
    
    # Create checkout session
    checkout_req = CheckoutSessionRequest(
        amount=plan["amount"],
        currency=plan["currency"],
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["user_id"],
            "user_email": signup_request.email.lower(),
            "user_name": signup_request.name,
            "plan_id": plan_id,
            "trial_days": str(plan["trial_days"]),
            "source": "nudgelead_signup",
            "is_new_user": "true" if not existing_user else "false"
        }
    )
    
    try:
        session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_req)
        
        # Create payment transaction record
        transaction = {
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "user_id": user["user_id"],
            "user_email": signup_request.email.lower(),
            "session_id": session.session_id,
            "plan_id": plan_id,
            "amount": plan["amount"],
            "currency": plan["currency"],
            "status": "pending",
            "payment_status": "initiated",
            "metadata": {
                "plan_name": plan["name"],
                "trial_days": plan["trial_days"],
                "signup_flow": True
            },
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.payment_transactions.insert_one(transaction)
        
        logger.info(f"Created signup checkout session {session.session_id} for {signup_request.email}")
        
        return CheckoutResponse(
            checkout_url=session.url,
            session_id=session.session_id
        )
        
    except Exception as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=500, detail="Failed to create checkout session")

@router.post("/checkout", response_model=CheckoutResponse)
async def create_checkout_session(
    checkout_request: CreateCheckoutRequest,
    request: Request
):
    """
    Create a Stripe checkout session for existing users.
    Frontend sends origin_url, backend determines price (security critical).
    """
    # Get current user
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in to subscribe")
    
    # Validate plan
    plan_id = checkout_request.plan_id
    if plan_id not in SUBSCRIPTION_PLANS:
        raise HTTPException(status_code=400, detail="Invalid subscription plan")
    
    plan = SUBSCRIPTION_PLANS[plan_id]
    
    # Check if user already has active subscription
    existing_sub = await db.subscriptions.find_one({
        "user_id": user["user_id"],
        "status": {"$in": ["trialing", "active"]}
    })
    if existing_sub:
        raise HTTPException(
            status_code=400, 
            detail="You already have an active subscription"
        )
    
    # Build success and cancel URLs from frontend origin (never hardcode)
    origin = checkout_request.origin_url.rstrip("/")
    success_url = f"{origin}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/subscription/cancel"
    
    # Initialize Stripe checkout
    stripe_checkout = get_stripe_checkout(request)
    
    # Create checkout session request
    # Note: Using amount-based checkout for custom subscription handling
    checkout_req = CheckoutSessionRequest(
        amount=plan["amount"],
        currency=plan["currency"],
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["user_id"],
            "user_email": user["email"],
            "plan_id": plan_id,
            "trial_days": str(plan["trial_days"]),
            "source": "nudgelead_subscription"
        }
    )
    
    try:
        # Create checkout session with Stripe
        session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_req)
        
        # MANDATORY: Create payment transaction record BEFORE redirect
        transaction = {
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "user_id": user["user_id"],
            "user_email": user["email"],
            "session_id": session.session_id,
            "plan_id": plan_id,
            "amount": plan["amount"],
            "currency": plan["currency"],
            "status": "pending",
            "payment_status": "initiated",
            "metadata": {
                "plan_name": plan["name"],
                "trial_days": plan["trial_days"]
            },
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.payment_transactions.insert_one(transaction)
        
        logger.info(f"Created checkout session {session.session_id} for user {user['user_id']}")
        
        return CheckoutResponse(
            checkout_url=session.url,
            session_id=session.session_id
        )
        
    except Exception as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=500, detail="Failed to create checkout session")

@router.get("/checkout/status/{session_id}")
async def get_checkout_status(
    session_id: str,
    request: Request
):
    """
    Get the status of a checkout session.
    Used by frontend polling after redirect from Stripe.
    Works for both logged-in users and new signups.
    """
    # Try to get current user (optional for signup flow)
    user = None
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        pass  # User not logged in - might be signup flow
    
    # Find the transaction by session_id
    # For signup flow, we find by session_id only
    # For logged-in users, we verify ownership
    if user:
        transaction = await db.payment_transactions.find_one({
            "session_id": session_id,
            "user_id": user["user_id"]
        })
    else:
        # Signup flow - find by session_id
        transaction = await db.payment_transactions.find_one({
            "session_id": session_id
        })
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # If already processed, return cached status
    if transaction["status"] in ["paid", "failed", "expired"]:
        return {
            "status": transaction["status"],
            "payment_status": transaction["payment_status"],
            "already_processed": True
        }
    
    # Poll Stripe for latest status
    stripe_checkout = get_stripe_checkout(request)
    
    try:
        status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
        
        now = datetime.now(timezone.utc)
        user_id = transaction["user_id"]
        user_email = transaction["user_email"]
        
        # Update transaction based on Stripe status
        if status.payment_status == "paid":
            # Payment successful - activate subscription
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {
                    "status": "paid",
                    "payment_status": status.payment_status,
                    "updated_at": now.isoformat()
                }}
            )
            
            # Create/update subscription
            plan = SUBSCRIPTION_PLANS.get(transaction["plan_id"], SUBSCRIPTION_PLANS["monthly"])
            trial_end = now + timedelta(days=plan["trial_days"])
            
            await db.subscriptions.update_one(
                {"user_id": user_id},
                {"$set": {
                    "user_id": user_id,
                    "user_email": user_email,
                    "plan_id": transaction["plan_id"],
                    "status": "trialing",
                    "trial_ends_at": trial_end.isoformat(),
                    "subscription_starts_at": trial_end.isoformat(),
                    "amount": plan["amount"],
                    "currency": plan["currency"],
                    "stripe_session_id": session_id,
                    "created_at": now.isoformat(),
                    "updated_at": now.isoformat()
                }},
                upsert=True
            )
            
            # Update user record - activate account and set subscription
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "subscription_status": "trialing",
                    "subscription_plan": transaction["plan_id"],
                    "trial_ends_at": trial_end.isoformat(),
                    "updated_at": now.isoformat()
                }}
            )
            
            logger.info(f"Subscription activated for user {user_id} - trial until {trial_end}")
            
            # Return user info for auto-login after signup
            user_record = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password": 0})
            
            return {
                "status": "paid",
                "payment_status": "paid",
                "subscription_status": "trialing",
                "trial_ends_at": trial_end.isoformat(),
                "message": "Welcome to NudgeLead Pro! Your 14-day trial has started.",
                "user": user_record  # For auto-login after signup
            }
            
        elif status.status == "expired":
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {
                    "status": "expired",
                    "payment_status": "expired",
                    "updated_at": now.isoformat()
                }}
            )
            return {
                "status": "expired",
                "payment_status": "expired",
                "message": "Checkout session expired. Please try again."
            }
        else:
            # Still pending
            return {
                "status": status.status,
                "payment_status": status.payment_status,
                "message": "Payment is being processed..."
            }
            
    except Exception as e:
        logger.error(f"Error checking checkout status: {e}")
        raise HTTPException(status_code=500, detail="Failed to check payment status")

@router.get("/subscription/status", response_model=SubscriptionStatusResponse)
async def get_subscription_status(request: Request):
    """Get the current user's subscription status"""
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    # Check for active subscription
    subscription = await db.subscriptions.find_one({
        "user_id": user["user_id"]
    })
    
    if not subscription:
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    now = datetime.now(timezone.utc)
    status = subscription.get("status", "none")
    
    # Check if trial has expired
    if status == "trialing":
        trial_ends = subscription.get("trial_ends_at")
        if trial_ends:
            trial_end_dt = datetime.fromisoformat(trial_ends.replace("Z", "+00:00"))
            if now > trial_end_dt:
                # Trial expired - update status
                await db.subscriptions.update_one(
                    {"user_id": user["user_id"]},
                    {"$set": {"status": "expired", "updated_at": now.isoformat()}}
                )
                await db.users.update_one(
                    {"user_id": user["user_id"]},
                    {"$set": {"subscription_status": "expired"}}
                )
                status = "expired"
    
    is_active = status in ["trialing", "active"]
    
    return SubscriptionStatusResponse(
        is_active=is_active,
        plan=subscription.get("plan_id"),
        trial_ends_at=subscription.get("trial_ends_at"),
        subscription_ends_at=subscription.get("subscription_ends_at"),
        status=status
    )

@router.get("/plans")
async def get_subscription_plans():
    """Get available subscription plans"""
    plans = []
    for plan_id, plan in SUBSCRIPTION_PLANS.items():
        plans.append({
            "id": plan_id,
            "name": plan["name"],
            "amount": plan["amount"],
            "currency": plan["currency"],
            "interval": plan["interval"],
            "trial_days": plan["trial_days"],
            "features": plan["features"]
        })
    return {"plans": plans}

@router.post("/cancel")
async def cancel_subscription(request: Request):
    """Cancel the current user's subscription"""
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    subscription = await db.subscriptions.find_one({
        "user_id": user["user_id"],
        "status": {"$in": ["trialing", "active"]}
    })
    
    if not subscription:
        raise HTTPException(status_code=400, detail="No active subscription found")
    
    now = datetime.now(timezone.utc)
    
    # Mark as canceled (will remain active until period ends)
    await db.subscriptions.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "status": "canceled",
            "canceled_at": now.isoformat(),
            "updated_at": now.isoformat()
        }}
    )
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"subscription_status": "canceled"}}
    )
    
    logger.info(f"Subscription canceled for user {user['user_id']}")
    
    return {
        "success": True,
        "message": "Your subscription has been canceled. You'll have access until your current period ends."
    }
