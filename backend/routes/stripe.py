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
import traceback
import resend

logger = logging.getLogger(__name__)

# Create router
router = APIRouter(prefix="/stripe", tags=["Payments"])

# MongoDB connection (will be set by main app)
db = None

# Alert configuration
ALERT_EMAIL = os.environ.get("ADMIN_ALERT_EMAIL", "nate@nudgelead.com")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "Followup@team.nudgelead.com")

def set_db(database):
    """Set the database connection from main app"""
    global db
    db = database

async def send_error_alert(error_type: str, error_message: str, user_email: str = None, extra_context: dict = None):
    """Send email alert when a critical error occurs"""
    try:
        resend.api_key = os.environ.get('RESEND_API_KEY')
        if not resend.api_key:
            logger.warning("RESEND_API_KEY not configured - cannot send error alert")
            return
        
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        
        # Build context details
        context_html = ""
        if extra_context:
            context_html = "<h3>Additional Context:</h3><ul>"
            for key, value in extra_context.items():
                context_html += f"<li><strong>{key}:</strong> {value}</li>"
            context_html += "</ul>"
        
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #DC2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 20px;">⚠️ NudgeLead Error Alert</h1>
            </div>
            <div style="background: #FEF2F2; padding: 20px; border: 1px solid #FECACA; border-top: none; border-radius: 0 0 8px 8px;">
                <h2 style="color: #991B1B; margin-top: 0;">{error_type}</h2>
                <p style="background: white; padding: 15px; border-radius: 4px; border-left: 4px solid #DC2626; font-family: monospace; white-space: pre-wrap; overflow-x: auto;">{error_message}</p>
                
                <h3>Details:</h3>
                <ul>
                    <li><strong>Time:</strong> {timestamp}</li>
                    <li><strong>User Email:</strong> {user_email or 'N/A'}</li>
                    <li><strong>Environment:</strong> {os.environ.get('ENVIRONMENT', 'production')}</li>
                </ul>
                
                {context_html}
                
                <hr style="border: none; border-top: 1px solid #FECACA; margin: 20px 0;">
                <p style="color: #6B7280; font-size: 12px;">This alert was sent automatically by NudgeLead error monitoring.</p>
            </div>
        </div>
        """
        
        params = {
            "from": f"NudgeLead Alerts <{SENDER_EMAIL}>",
            "to": [ALERT_EMAIL],
            "subject": f"🚨 {error_type} - NudgeLead Alert",
            "html": html_content,
        }
        
        resend.Emails.send(params)
        logger.info(f"Error alert sent to {ALERT_EMAIL}: {error_type}")
        
    except Exception as e:
        logger.error(f"Failed to send error alert: {e}")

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
    
    # Debug: Log configuration
    logger.info("=== SIGNUP CHECKOUT DEBUG ===")
    logger.info(f"STRIPE_API_KEY defined: {bool(os.environ.get('STRIPE_API_KEY'))}")
    logger.info(f"STRIPE_API_KEY prefix: {os.environ.get('STRIPE_API_KEY', '')[:12]}...")
    logger.info(f"STRIPE_PRICE_ID: {STRIPE_PRICE_ID}")
    
    try:
        stripe_client = get_stripe_client()
        logger.info(f"Stripe client initialized: {bool(stripe_client)}")
    except Exception as e:
        logger.error(f"Failed to initialize Stripe client: {e}")
        logger.error(traceback.format_exc())
        
        # Send alert email for Stripe init failure
        await send_error_alert(
            error_type="Stripe Initialization Failed",
            error_message=f"Could not initialize Stripe client.\n\nError: {str(e)}\n\nSTRIPE_API_KEY defined: {bool(os.environ.get('STRIPE_API_KEY'))}\nKey prefix: {os.environ.get('STRIPE_API_KEY', '')[:12]}...",
            user_email=signup_request.email,
            extra_context={
                "Origin URL": signup_request.origin_url,
                "User Name": signup_request.name,
            }
        )
        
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
                "password_hash": hashed_password.decode('utf-8'),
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
        
        # Send alert email
        await send_error_alert(
            error_type="User Creation Failed During Checkout",
            error_message=f"{type(e).__name__}: {str(e)}\n\n{traceback.format_exc()}",
            user_email=signup_request.email,
            extra_context={
                "Origin URL": signup_request.origin_url,
                "User Name": signup_request.name,
            }
        )
        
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
        
        # Send alert email
        await send_error_alert(
            error_type="Stripe Customer Creation Failed",
            error_message=f"{type(e).__name__}: {str(e)}\n\n{traceback.format_exc()}",
            user_email=signup_request.email,
            extra_context={
                "Origin URL": signup_request.origin_url,
                "User ID": user_id,
                "User Name": signup_request.name,
                "Stripe Key Prefix": os.environ.get('STRIPE_API_KEY', '')[:12] + "...",
            }
        )
        
        raise HTTPException(status_code=500, detail=f"Stripe customer error: {str(e)}")
    
    # Build success and cancel URLs
    origin = signup_request.origin_url.rstrip("/")
    success_url = f"{origin}/app/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/app/subscription/cancel"
    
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
        error_msg = str(e)
        logger.error(f"Stripe API error: {e}")
        logger.error(f"Stripe error type: {type(e).__name__}")
        logger.error(f"Stripe error code: {getattr(e, 'code', 'N/A')}")
        logger.error(traceback.format_exc())
        
        # Send alert email
        await send_error_alert(
            error_type="Stripe Checkout Failed",
            error_message=f"{type(e).__name__}: {error_msg}\n\nCode: {getattr(e, 'code', 'N/A')}",
            user_email=signup_request.email,
            extra_context={
                "Origin URL": signup_request.origin_url,
                "Price ID": STRIPE_PRICE_ID,
                "User Name": signup_request.name,
                "Stripe Key Prefix": os.environ.get('STRIPE_API_KEY', '')[:12] + "...",
            }
        )
        
        raise HTTPException(status_code=500, detail=f"Payment error: {error_msg}")
    except Exception as e:
        error_msg = str(e)
        logger.error(f"Unexpected error in checkout: {e}")
        logger.error(traceback.format_exc())
        
        # Send alert email
        await send_error_alert(
            error_type="Checkout Error (Unexpected)",
            error_message=f"{type(e).__name__}: {error_msg}\n\n{traceback.format_exc()}",
            user_email=signup_request.email,
            extra_context={
                "Origin URL": signup_request.origin_url,
                "Price ID": STRIPE_PRICE_ID,
                "User Name": signup_request.name,
            }
        )
        
        raise HTTPException(status_code=500, detail=f"Checkout error: {error_msg}")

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
    success_url = f"{origin}/app/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/app/subscription/cancel"
    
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
        
        # Send alert email
        await send_error_alert(
            error_type="Stripe Checkout Failed (Existing User)",
            error_message=f"{type(e).__name__}: {str(e)}",
            user_email=user["email"],
            extra_context={
                "Origin URL": checkout_request.origin_url,
                "User ID": user["user_id"],
                "Price ID": STRIPE_PRICE_ID,
            }
        )
        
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
        
        # Find transaction in our DB (for future use)
        _ = await db.payment_transactions.find_one({"session_id": session_id})
        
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
    """Get current user's subscription status.
    
    Checks multiple sources:
    1. subscriptions collection
    2. user document (subscription_status, stripe_subscription_id)
    3. Optionally fetches from Stripe API if we have a subscription ID
    """
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    user_id = user["user_id"]
    
    # First check subscriptions collection
    subscription = await db.subscriptions.find_one({"user_id": user_id}, {"_id": 0})
    
    # If not found in subscriptions, check user document
    if not subscription:
        # User might have subscription data directly on their document
        user_sub_status = user.get("subscription_status")
        stripe_sub_id = user.get("stripe_subscription_id")
        
        if user_sub_status in ["trialing", "active"] or stripe_sub_id:
            # Try to get live data from Stripe if we have a subscription ID
            if stripe_sub_id:
                try:
                    stripe_client = get_stripe_client()
                    stripe_sub = stripe_client.Subscription.retrieve(stripe_sub_id)
                    
                    trial_end = None
                    if stripe_sub.trial_end:
                        trial_end = datetime.fromtimestamp(stripe_sub.trial_end, tz=timezone.utc).isoformat()
                    
                    current_period_end = None
                    if stripe_sub.current_period_end:
                        current_period_end = datetime.fromtimestamp(stripe_sub.current_period_end, tz=timezone.utc).isoformat()
                    
                    # Also save to subscriptions collection for future queries
                    sub_data = {
                        "user_id": user_id,
                        "stripe_subscription_id": stripe_sub_id,
                        "stripe_customer_id": user.get("stripe_customer_id"),
                        "status": stripe_sub.status,
                        "trial_ends_at": trial_end,
                        "current_period_end": current_period_end,
                        "cancel_at_period_end": stripe_sub.cancel_at_period_end,
                        "plan_id": "monthly",
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }
                    await db.subscriptions.update_one(
                        {"user_id": user_id},
                        {"$set": sub_data},
                        upsert=True
                    )
                    
                    return SubscriptionStatusResponse(
                        is_active=stripe_sub.status in ["trialing", "active"],
                        plan="monthly",
                        trial_ends_at=trial_end,
                        current_period_end=current_period_end,
                        status=stripe_sub.status,
                        cancel_at_period_end=stripe_sub.cancel_at_period_end
                    )
                except Exception as e:
                    logger.error(f"Error fetching subscription from Stripe: {e}")
                    # Fall through to return status from user document
            
            # If we couldn't get from Stripe, use user document data
            if user_sub_status:
                return SubscriptionStatusResponse(
                    is_active=user_sub_status in ["trialing", "active"],
                    plan="monthly",
                    trial_ends_at=user.get("trial_ends_at"),
                    current_period_end=None,
                    status=user_sub_status,
                    cancel_at_period_end=False
                )
        
        # No subscription found anywhere
        return SubscriptionStatusResponse(
            is_active=False,
            status="none"
        )
    
    # Found subscription in subscriptions collection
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


@router.post("/sync-subscription")
async def sync_subscription_from_stripe(request: Request):
    """Sync subscription data from Stripe API.
    
    Use this when local data is out of sync with Stripe.
    Fetches the latest subscription data from Stripe and updates local DB.
    Searches by: subscription_id, customer_id, or email address.
    """
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    user_id = user["user_id"]
    user_email = user.get("email", "").lower()
    stripe_customer_id = user.get("stripe_customer_id")
    stripe_subscription_id = user.get("stripe_subscription_id")
    
    # Also check subscriptions collection
    if not stripe_subscription_id:
        sub_doc = await db.subscriptions.find_one({"user_id": user_id}, {"_id": 0})
        if sub_doc:
            stripe_subscription_id = sub_doc.get("stripe_subscription_id")
            stripe_customer_id = stripe_customer_id or sub_doc.get("stripe_customer_id")
    
    try:
        stripe_sub = None
        
        # Method 1: If we have subscription ID, fetch it directly
        if stripe_subscription_id:
            logger.info(f"Syncing by subscription ID: {stripe_subscription_id}")
            stripe_sub = stripe_client.Subscription.retrieve(stripe_subscription_id)
            stripe_customer_id = stripe_sub.customer
            
        # Method 2: Find subscription by customer ID
        elif stripe_customer_id:
            logger.info(f"Syncing by customer ID: {stripe_customer_id}")
            subscriptions = stripe_client.Subscription.list(customer=stripe_customer_id, limit=1)
            if subscriptions.data:
                stripe_sub = subscriptions.data[0]
                stripe_subscription_id = stripe_sub.id
                
        # Method 3: Search for customer by email, then get their subscription
        if not stripe_sub and user_email:
            logger.info(f"Searching Stripe customer by email: {user_email}")
            customers = stripe_client.Customer.list(email=user_email, limit=1)
            if customers.data:
                stripe_customer_id = customers.data[0].id
                logger.info(f"Found customer by email: {stripe_customer_id}")
                
                # Now get their subscriptions
                subscriptions = stripe_client.Subscription.list(customer=stripe_customer_id, limit=1)
                if subscriptions.data:
                    stripe_sub = subscriptions.data[0]
                    stripe_subscription_id = stripe_sub.id
                    logger.info(f"Found subscription: {stripe_subscription_id}")
        
        if not stripe_sub:
            raise HTTPException(
                status_code=404, 
                detail="No subscription found in Stripe for this email address"
            )
        
        trial_end = None
        if stripe_sub.trial_end:
            trial_end = datetime.fromtimestamp(stripe_sub.trial_end, tz=timezone.utc).isoformat()
        
        current_period_end = None
        if stripe_sub.current_period_end:
            current_period_end = datetime.fromtimestamp(stripe_sub.current_period_end, tz=timezone.utc).isoformat()
        
        # Update subscriptions collection
        sub_data = {
            "user_id": user_id,
            "stripe_subscription_id": stripe_subscription_id,
            "stripe_customer_id": stripe_customer_id,
            "status": stripe_sub.status,
            "trial_ends_at": trial_end,
            "current_period_end": current_period_end,
            "cancel_at_period_end": stripe_sub.cancel_at_period_end,
            "plan_id": "monthly",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.subscriptions.update_one(
            {"user_id": user_id},
            {"$set": sub_data},
            upsert=True
        )
        
        # Also update user document
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "subscription_status": stripe_sub.status,
                "stripe_subscription_id": stripe_subscription_id,
                "stripe_customer_id": stripe_customer_id,
                "trial_ends_at": trial_end,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        logger.info(f"Synced subscription for user {user_id}: status={stripe_sub.status}")
        
        return {
            "message": "Subscription synced successfully",
            "status": stripe_sub.status,
            "trial_ends_at": trial_end,
            "current_period_end": current_period_end,
            "cancel_at_period_end": stripe_sub.cancel_at_period_end
        }
        
    except stripe.error.StripeError as e:
        logger.error(f"Stripe error syncing subscription: {e}")
        raise HTTPException(status_code=500, detail=f"Stripe error: {str(e)}")


@router.post("/cancel")
async def cancel_subscription(request: Request):
    """Cancel subscription at end of billing period"""
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    # Get subscription from DB
    subscription = await db.subscriptions.find_one({
        "user_id": user["user_id"],
        "status": {"$in": ["trialing", "active"]}
    })
    
    if not subscription or not subscription.get("stripe_subscription_id"):
        raise HTTPException(status_code=400, detail="No active subscription found")
    
    try:
        # Cancel at period end (user keeps access until end of billing cycle)
        stripe_client.Subscription.modify(
            subscription["stripe_subscription_id"],
            cancel_at_period_end=True
        )
        
        # Update our database
        await db.subscriptions.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "cancel_at_period_end": True,
                "canceled_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"subscription_cancel_at_period_end": True}}
        )
        
        logger.info(f"Subscription canceled for user {user['user_id']}")
        
        return {
            "success": True,
            "message": "Your subscription has been canceled. You'll have access until the end of your current billing period."
        }
        
    except stripe.error.StripeError as e:
        logger.error(f"Stripe cancel error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to cancel: {str(e)}")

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

class PortalRequest(BaseModel):
    return_url: Optional[str] = None


@router.post("/portal")
async def create_portal_session(request: Request, portal_request: PortalRequest = None):
    """Create Stripe Customer Portal session for self-service subscription management.
    
    Allows users to:
    - Cancel their subscription
    - Update payment methods
    - View billing history and invoices
    - Update billing information
    """
    stripe_client = get_stripe_client()
    
    try:
        user = await get_current_user_from_request(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Please log in")
    
    stripe_customer_id = user.get("stripe_customer_id")
    
    if not stripe_customer_id:
        # Try to find customer ID from subscriptions collection
        subscription = await db.subscriptions.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if subscription:
            stripe_customer_id = subscription.get("stripe_customer_id")
    
    if not stripe_customer_id:
        raise HTTPException(
            status_code=400, 
            detail="No billing account found. Please contact support if you believe this is an error."
        )
    
    try:
        # Determine return URL - use provided URL, origin header, or default to production
        if portal_request and portal_request.return_url:
            return_url = portal_request.return_url
        else:
            origin = request.headers.get("origin") or request.headers.get("referer", "").split("/app")[0]
            if not origin or "localhost" in origin:
                origin = "https://nudgelead.com"
            return_url = f"{origin}/app/settings"
        
        logger.info(f"Creating portal session for customer {stripe_customer_id}, return_url: {return_url}")
        
        portal_session = stripe_client.billing_portal.Session.create(
            customer=stripe_customer_id,
            return_url=return_url
        )
        
        logger.info(f"Portal session created: {portal_session.id}")
        
        # Return both keys for compatibility
        return {
            "portal_url": portal_session.url,
            "url": portal_session.url
        }
        
    except stripe.error.StripeError as e:
        logger.error(f"Stripe portal error for customer {stripe_customer_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Portal error: {str(e)}")
