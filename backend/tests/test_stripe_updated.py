"""
Stripe Payment Integration Tests - Updated Flow for NudgeLead
Tests:
  - POST /api/stripe/signup-checkout - Combined signup + checkout for new users
  - POST /api/stripe/checkout - For logged-in users without active subscription
  - GET /api/stripe/checkout/status/{session_id} - Works without auth for signup flow
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
EXISTING_USER_EMAIL = "testai2@test.com"
EXISTING_USER_PASSWORD = "test123"

class TestStripeSignupCheckout:
    """Tests for POST /api/stripe/signup-checkout - Combined signup + checkout"""
    
    def test_signup_checkout_creates_pending_user_and_returns_url(self):
        """New user signup should create pending user and return Stripe checkout URL"""
        # Generate unique test email
        test_email = f"test_stripe_signup_{uuid.uuid4().hex[:8]}@test.com"
        
        response = requests.post(f"{BASE_URL}/api/stripe/signup-checkout", json={
            "name": "Test Signup User",
            "email": test_email,
            "password": "testpass123",
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "checkout_url" in data, "Response should contain checkout_url"
        assert "session_id" in data, "Response should contain session_id"
        assert data["checkout_url"].startswith("http"), "checkout_url should be a valid URL"
        assert "checkout.stripe.com" in data["checkout_url"], "Should redirect to Stripe checkout"
        assert len(data["session_id"]) > 0, "session_id should not be empty"
        print(f"PASS: Signup checkout created pending user and session: {data['session_id'][:20]}...")
    
    def test_signup_checkout_blocks_existing_subscribed_user(self):
        """If user already exists with active subscription, should return error"""
        # Try to signup with existing subscribed user's email
        # This test verifies the error message when user already has subscription
        response = requests.post(f"{BASE_URL}/api/stripe/signup-checkout", json={
            "name": "Test User",
            "email": EXISTING_USER_EMAIL,
            "password": "wrongpass",
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        
        # Could be 200 (user exists but no subscription) or 400 (user has subscription)
        if response.status_code == 400:
            data = response.json()
            assert "already exists" in data.get("detail", "").lower(), f"Expected 'already exists' error, got: {data}"
            print("PASS: Signup checkout blocks existing subscribed user correctly")
        elif response.status_code == 200:
            # User exists but doesn't have active subscription - checkout allowed
            data = response.json()
            assert "checkout_url" in data
            print("PASS: Signup checkout allows existing user without subscription to checkout")
        else:
            pytest.fail(f"Unexpected status code: {response.status_code}, body: {response.text}")
    
    def test_signup_checkout_validates_required_fields(self):
        """Should validate all required fields"""
        # Missing email
        response = requests.post(f"{BASE_URL}/api/stripe/signup-checkout", json={
            "name": "Test User",
            "password": "testpass123",
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        assert response.status_code == 422, f"Expected 422 for missing email, got {response.status_code}"
        print("PASS: Signup checkout validates required email field")
    
    def test_signup_checkout_invalid_plan(self):
        """Should return 400 for invalid plan_id"""
        test_email = f"test_invalid_plan_{uuid.uuid4().hex[:8]}@test.com"
        
        response = requests.post(f"{BASE_URL}/api/stripe/signup-checkout", json={
            "name": "Test User",
            "email": test_email,
            "password": "testpass123",
            "plan_id": "invalid_plan",
            "origin_url": "https://test.com"
        })
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "invalid" in data.get("detail", "").lower(), f"Expected 'invalid' in error, got: {data}"
        print("PASS: Signup checkout returns 400 for invalid plan")


class TestStripeCheckoutForExistingUser:
    """Tests for POST /api/stripe/checkout - For existing logged-in users"""
    
    def test_checkout_requires_auth(self):
        """Checkout should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/checkout", json={
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: POST /api/stripe/checkout requires authentication")
    
    def test_checkout_creates_session_for_logged_in_user(self):
        """Checkout should create a Stripe session for logged-in user"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": EXISTING_USER_EMAIL,
            "password": EXISTING_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Create checkout
        response = session.post(f"{BASE_URL}/api/stripe/checkout", json={
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        
        # User might already have active subscription - both 200 and 400 are valid
        if response.status_code == 400:
            data = response.json()
            if "already have an active subscription" in data.get("detail", ""):
                print("PASS: Checkout correctly blocks user with active subscription")
                return
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "checkout_url" in data, "Response should contain checkout_url"
        assert "session_id" in data, "Response should contain session_id"
        assert "checkout.stripe.com" in data["checkout_url"], "Should redirect to Stripe checkout"
        print(f"PASS: Checkout created session for logged-in user: {data['session_id'][:20]}...")


class TestStripeCheckoutStatus:
    """Tests for GET /api/stripe/checkout/status/{session_id} - Works without auth for signup flow"""
    
    def test_checkout_status_works_without_auth_for_signup(self):
        """Checkout status should work without auth for signup flow transactions"""
        # First create a signup checkout to get a session_id
        test_email = f"test_status_check_{uuid.uuid4().hex[:8]}@test.com"
        
        signup_response = requests.post(f"{BASE_URL}/api/stripe/signup-checkout", json={
            "name": "Test Status User",
            "email": test_email,
            "password": "testpass123",
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        
        assert signup_response.status_code == 200, f"Signup failed: {signup_response.status_code}"
        session_id = signup_response.json()["session_id"]
        
        # Now check status WITHOUT auth (for signup flow)
        status_response = requests.get(f"{BASE_URL}/api/stripe/checkout/status/{session_id}")
        
        # Should return 200 (pending status expected since payment not completed)
        assert status_response.status_code == 200, f"Expected 200, got {status_response.status_code}: {status_response.text}"
        
        data = status_response.json()
        assert "status" in data, "Response should contain status"
        assert "payment_status" in data, "Response should contain payment_status"
        print(f"PASS: Checkout status works without auth for signup flow: status={data['status']}")
    
    def test_checkout_status_returns_404_for_invalid_session(self):
        """Invalid session ID should return 404"""
        response = requests.get(f"{BASE_URL}/api/stripe/checkout/status/fake_session_xyz")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("PASS: Invalid session ID returns 404")


class TestStripeLoginThenCheckoutFlow:
    """Tests for the existing user login + checkout flow"""
    
    def test_login_then_checkout_flow(self):
        """Test the full flow: login -> check subscription -> create checkout"""
        session = requests.Session()
        
        # Step 1: Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": EXISTING_USER_EMAIL,
            "password": EXISTING_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        print("Step 1 PASS: Login successful")
        
        # Step 2: Check subscription status
        status_response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert status_response.status_code == 200, f"Status check failed: {status_response.status_code}"
        status_data = status_response.json()
        print(f"Step 2 PASS: Subscription status: {status_data['status']}")
        
        # Step 3: If no active subscription, create checkout
        if not status_data.get("is_active"):
            checkout_response = session.post(f"{BASE_URL}/api/stripe/checkout", json={
                "plan_id": "monthly",
                "origin_url": "https://test.com"
            })
            assert checkout_response.status_code == 200, f"Checkout failed: {checkout_response.status_code}"
            checkout_data = checkout_response.json()
            assert "checkout_url" in checkout_data
            assert "checkout.stripe.com" in checkout_data["checkout_url"]
            print(f"Step 3 PASS: Checkout URL created")
        else:
            print(f"Step 3 SKIP: User has active subscription (status: {status_data['status']})")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
