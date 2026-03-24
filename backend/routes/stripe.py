"""
Stripe Subscription Integration for NudgeLead
Handles subscription checkout with 14-day trial + $29/month
Uses Stripe's native subscription mode with Price ID
"""
from fastapi import APIRouter, HTTPException, Request, Header
from pydantic import BaseModel, Field
from typing import Optional, Dict
from datetime import datetime, timezone, timedelta
import os
import logging
import uuid
import stripe
import json

logger = logging.getLogger(__name__)

# Create router
router = APIRouter(prefix="/stripe", tags=["Payments"])

# MongoDB connection (will be set by main app)
db = None

def set_db(database):
    """Set the database connection from main app"""
    global db
    db = database

# ============ STRIPE CONFIGURATION ============
# Price ID from Stripe Dashboard for $29/month subscription
STRIPE_PRICE_ID = "price_1T4ZzqC54XWXvEFjJavxRJPs"
TRIAL_PERIOD_DAYS = 14

# Plan features for display
PLAN_FEATURES = [
    "Unlimited leads",
    "AI follow-up suggestions", 
    "Daily email summaries",
    "Phone scripts",
    "Momentum Mode",
    "FIS Score tracking"
]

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
    current_period_end: Optional[str] = None
    status: str  # "trialing", "active", "canceled", "past_due", "unpaid", "none"
    cancel_at_period_end: bool = False

# ============ HELPER FUNCTIONS ============

def get_stripe_client():
    """Get configured Stripe client"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    stripe.api_key = api_key
    return stripe

async def get_current_user_from_request(request: Request) -> dict:
    """Get current user from session cookie"""
    from server import get_current_user
    return await get_current_user(request)

async def get_or_create_stripe_customer(user_email: str, user_name: str, user_id: str) -> str:
    """Get existing Stripe customer or create new one"""
    stripe_client = get_stripe_client()
    
    # Check if user already has a Stripe customer ID
    user = await db.users.find_one({"user_id": user_id})
    if user and user.get("stripe_customer_id"):
        return user["stripe_customer_id"]
    
    # Check if customer exists in Stripe by email
    customers = stripe_client.Customer.list(email=user_email, limit=1)
    if customers.data:
        customer_id = customers.data[0].id
    else:
        # Create new customer
        customer = stripe_client.Customer.create(
            email=user_email,
            name=user_name,
            metadata={"user_id": user_id}
        )
        customer_id = customer.id
    
    # Store customer ID in user record
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"stripe_customer_id": customer_id}}
    )
    
    return customer_id

# ============ ENDPOINTS ============

@router.post("/signup-checkout", response_model=CheckoutResponse)
async def signup_and_checkout(
    signup_request: SignupCheckoutRequest,
    request: Request
):
    """
    Combined signup + subscription checkout for new users.
    1. Creates a pending user account
    2. Creates Stripe checkout session in subscription mode
    3. After successful payment, webhook activates the account
    """
    import bcrypt
    import traceback
    
    # Debug: Log configuration
    logger.info(f"=== SIGNUP CHECKOUT DEBUG ===")
    logger.info(f"STRIPE_API_KEY defined: {bool(os.environ.get('STRIPE_API_KEY'))}")
    logger.info(f"STRIPE_API_KEY prefix: {os.environ.get('STRIPE_API_KEY', '')[:12]}...")
    logger.info(f"STRIPE_PRICE_ID: {STRIPE_PRICE_ID}")
    
    try:
        stripe_client = get_stripe_client()
        logger.info(f"Stripe client initialized: {bool(stripe_client)}")
    except Exception as e:
        logger.error(f"Failed to initialize Stripe client: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Stripe init error: {str(e)}")
    
    try:
        # Check if email already exists with active subscription
        existing_user = await db.users.find_one({"email": signup_request.email.lower()})
        if existing_user:
            if existing_user.get("subscription_status") in ["trialing", "active"]:
                raise HTTPException(
                    status_code=400, 
                    detail="An account with this email already exists and has an active subscription. Please sign in."
                )
            # User exists but no active subscription - allow them to continue
            user = existing_user
            user_id = user["user_id"]
            logger.info(f"Existing user found: {user_id}")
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
                "subscription_status": "pending",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(user)
            logger.info(f"Created pending user: {user_id} ({signup_request.email})")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"User creation error: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"User creation error: {str(e)}")
    
    try:
        # Get or create Stripe customer
        customer_id = await get_or_create_stripe_customer(
            signup_request.email.lower(),
            signup_request.name,
            user_id
        )
        logger.info(f"Stripe customer ID: {customer_id}")
    except Exception as e:
        logger.error(f"Stripe customer error: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Stripe customer error: {str(e)}")
    
    # Build success and cancel URLs
    origin = signup_request.origin_url.rstrip("/")
    success_url = f"{origin}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/subscription/cancel"
    
    try:
        logger.info(f"Creating checkout session with price: {STRIPE_PRICE_ID}")
        # Create Stripe Checkout Session in SUBSCRIPTION mode
        checkout_session = stripe_client.checkout.Session.create(
            customer=customer_id,
            payment_method_types=["card"],
            mode="subscription",  # SUBSCRIPTION MODE
            line_items=[{
                "price": STRIPE_PRICE_ID,
                "quantity": 1,
            }],
            subscription_data={
                "trial_period_days": TRIAL_PERIOD_DAYS,  # 14-day trial
                "metadata": {
                    "user_id": user_id,
                }
            },
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={
                "user_id": user_id,
                "user_email": signup_request.email.lower(),
                "signup_flow": "true"
            }
        )
        
        logger.info(f"Checkout session created successfully: {checkout_session.id}")
        
        # Store checkout session info
        await db.payment_transactions.insert_one({
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "user_email": signup_request.email.lower(),
            "session_id": checkout_session.id,
            "stripe_customer_id": customer_id,
            "status": "pending",
            "type": "subscription",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        
        logger.info(f"Created subscription checkout session {checkout_session.id} for user {user_id}")
        
        return CheckoutResponse(
            checkout_url=checkout_session.url,
            session_id=checkout_session.id
        )
        
    except stripe.error.StripeError as e:
        logger.error(f"Stripe API error: {e}")
        logger.error(f"Stripe error type: {type(e).__name__}")
        logger.error(f"Stripe error code: {getattr(e, 'code', 'N/A')}")
        import traceback
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Payment error: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error in checkout: {e}")
        import traceback
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Checkout error: {str(e)}")

@router.post("/checkout", response_model=CheckoutResponse)
async def create_checkout_session(
    checkout_request: CreateCheckoutRequest,
    request: Request
):
    """
    Create subscription checkout for existing logged-in users.
    """
    stripe_client = get_stripe_client()
    
    # Get current user
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in to subscribe")
    
    # Check if user already has active subscription
    if user.get("subscription_status") in ["trialing", "active"]:
        raise HTTPException(status_code=400, detail="You already have an active subscription")
    
    # Get or create Stripe customer
    customer_id = await get_or_create_stripe_customer(
        user["email"],
        user.get("name", ""),
        user["user_id"]
    )
    
    # Build URLs
    origin = checkout_request.origin_url.rstrip("/")
    success_url = f"{origin}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/subscription/cancel"
    
    try:
        # Create Stripe Checkout Session in SUBSCRIPTION mode
        checkout_session = stripe_client.checkout.Session.create(
            customer=customer_id,
            payment_method_types=["card"],
            mode="subscription",
            line_items=[{
                "price": STRIPE_PRICE_ID,
                "quantity": 1,
            }],
            subscription_data={
                "trial_period_days": TRIAL_PERIOD_DAYS,
                "metadata": {
                    "user_id": user["user_id"],
                }
            },
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={
                "user_id": user["user_id"],
                "user_email": user["email"],
                "signup_flow": "false"
            }
        )
        
        # Store checkout session info
        await db.payment_transactions.insert_one({
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "user_id": user["user_id"],
            "user_email": user["email"],
            "session_id": checkout_session.id,
            "stripe_customer_id": customer_id,
            "status": "pending",
            "type": "subscription",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        
        logger.info(f"Created subscription checkout {checkout_session.id} for existing user {user['user_id']}")
        
        return CheckoutResponse(
            checkout_url=checkout_session.url,
            session_id=checkout_session.id
        )
        
    except stripe.error.StripeError as e:
        logger.error(f"Stripe error: {e}")
        raise HTTPException(status_code=500, detail=f"Payment error: {str(e)}")

@router.get("/checkout/status/{session_id}")
async def get_checkout_status(session_id: str, request: Request):
    """
    Get checkout session status - used for polling after redirect.
    Works without auth for signup flow.
    """
    stripe_client = get_stripe_client()
    
    try:
        # Retrieve session from Stripe
        session = stripe_client.checkout.Session.retrieve(session_id)
        
        # Find transaction in our DB
        transaction = await db.payment_transactions.find_one({"session_id": session_id})
        
        if session.status == "complete":
            # Get subscription details
            if session.subscription:
                subscription = stripe_client.Subscription.retrieve(session.subscription)
                
                return {
                    "status": "complete",
                    "payment_status": session.payment_status,
                    "subscription_status": subscription.status,
                    "trial_end": datetime.fromtimestamp(subscription.trial_end, tz=timezone.utc).isoformat() if subscription.trial_end else None,
                    "current_period_end": datetime.fromtimestamp(subscription.current_period_end, tz=timezone.utc).isoformat(),
                    "message": "Welcome to NudgeLead Pro! Your subscription is active."
                }
            
            return {
                "status": "complete",
                "payment_status": session.payment_status,
                "message": "Payment successful!"
            }
        
        elif session.status == "expired":
            return {
                "status": "expired",
                "message": "Checkout session expired. Please try again."
            }
        
        else:
            return {
                "status": session.status,
                "message": "Processing..."
            }
            
    except stripe.error.StripeError as e:
        logger.error(f"Stripe error checking session: {e}")
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/subscription/status", response_model=SubscriptionStatusResponse)
async def get_subscription_status(request: Request):
    """Get current user's subscription status"""
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    # Check subscription in database
    subscription = await db.subscriptions.find_one({"user_id": user["user_id"]})
    
    if not subscription:
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    status = subscription.get("status", "none")
    is_active = status in ["trialing", "active"]
    
    return SubscriptionStatusResponse(
        is_active=is_active,
        plan="monthly",
        trial_ends_at=subscription.get("trial_ends_at"),
        current_period_end=subscription.get("current_period_end"),
        status=status,
        cancel_at_period_end=subscription.get("cancel_at_period_end", False)
    )

@router.get("/plans")
async def get_subscription_plans():
    """Get available subscription plans"""
    return {
        "plans": [{
            "id": "monthly",
            "name": "NudgeLead Pro",
            "price": 29,
            "currency": "usd",
            "interval": "month",
            "trial_days": TRIAL_PERIOD_DAYS,
            "features": PLAN_FEATURES,
            "stripe_price_id": STRIPE_PRICE_ID
        }]
    }

@router.post("/cancel")
async def cancel_subscription(request: Request):
    """Cancel a user's Stripe subscription immediately and update DB state."""
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    # Get active subscription from DB
    subscription = await db.subscriptions.find_one({
        "user_id": user["user_id"],
        "status": {"$in": ["trialing", "active"]}
    })
    
    if not subscription or not subscription.get("stripe_subscription_id"):
        raise HTTPException(status_code=400, detail="No active subscription found")
    
    subscription_id = subscription["stripe_subscription_id"]
    user_id = user["user_id"]
    now = datetime.now(timezone.utc).isoformat()

    try:
        # Cancel the Stripe subscription immediately via Stripe API
        stripe_client.Subscription.delete(subscription_id)

        # Update subscription record in MongoDB
        await db.subscriptions.update_one(
            {"stripe_subscription_id": subscription_id},
            {"$set": {
                "status": "canceled",
                "cancel_at_period_end": False,
                "canceled_at": now,
                "current_period_end": subscription.get("current_period_end"),
                "updated_at": now
            }}
        )

        # Update user record in MongoDB
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "subscription_status": "canceled",
                "subscription_cancel_at_period_end": False,
                "updated_at": now
            }}
        )

        logger.info(f"Subscription canceled for user {user_id} (stripe_subscription_id={subscription_id})")

        return {
            "success": True,
            "message": "Your subscription has been canceled." 
        }
    except stripe.error.StripeError as e:
        logger.error(f"Stripe cancel error for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to cancel subscription: {str(e)}")

@router.post("/reactivate")
async def reactivate_subscription(request: Request):
    """Reactivate a canceled subscription before it ends"""
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    subscription = await db.subscriptions.find_one({
        "user_id": user["user_id"],
        "cancel_at_period_end": True
    })
    
    if not subscription or not subscription.get("stripe_subscription_id"):
        raise HTTPException(status_code=400, detail="No canceled subscription found")
    
    try:
        # Reactivate subscription
        stripe_client.Subscription.modify(
            subscription["stripe_subscription_id"],
            cancel_at_period_end=False
        )
        
        await db.subscriptions.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "cancel_at_period_end": False,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"subscription_cancel_at_period_end": False}}
        )
        
        return {"success": True, "message": "Subscription reactivated!"}
        
    except stripe.error.StripeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to reactivate: {str(e)}")

# ============ CUSTOMER PORTAL ============

@router.post("/portal")
async def create_portal_session(request: Request):
    """Create Stripe Customer Portal session for self-service management"""
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    if not user.get("stripe_customer_id"):
        raise HTTPException(status_code=400, detail="No billing account found")
    
    try:
        # Get origin from request
        origin = request.headers.get("origin", "https://sales-nudge.preview.emergentagent.com")
        
        portal_session = stripe_client.billing_portal.Session.create(
            customer=user["stripe_customer_id"],
            return_url=f"{origin}/settings"
        )
        
        return {"url": portal_session.url}
        
    except stripe.error.StripeError as e:
        raise HTTPException(status_code=500, detail=f"Portal error: {str(e)}")
