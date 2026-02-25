"""
Stripe Payment Integration Tests for NudgeLead
Tests: checkout, plans, subscription status, cancel endpoints
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_USER_EMAIL = "testai2@test.com"
TEST_USER_PASSWORD = "test123"

class TestStripePlans:
    """Tests for GET /api/stripe/plans endpoint"""
    
    def test_get_plans_returns_success(self):
        """Plans endpoint should return 200 and list of plans"""
        response = requests.get(f"{BASE_URL}/api/stripe/plans")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "plans" in data, "Response should contain 'plans' key"
        assert isinstance(data["plans"], list), "Plans should be a list"
        assert len(data["plans"]) > 0, "Should have at least one plan"
        print("PASS: GET /api/stripe/plans returns 200 with plans list")
    
    def test_plan_has_required_fields(self):
        """Each plan should have all required fields"""
        response = requests.get(f"{BASE_URL}/api/stripe/plans")
        assert response.status_code == 200
        
        plans = response.json()["plans"]
        plan = plans[0]
        
        required_fields = ["id", "name", "amount", "currency", "interval", "trial_days", "features"]
        for field in required_fields:
            assert field in plan, f"Plan missing required field: {field}"
        
        assert plan["id"] == "monthly"
        assert plan["amount"] == 29
        assert plan["currency"] == "usd"
        assert plan["interval"] == "month"
        assert plan["trial_days"] == 14
        assert isinstance(plan["features"], list)
        assert len(plan["features"]) > 0, "Plan should have features"
        print("PASS: Plan has all required fields with correct values")


class TestStripeSubscriptionStatus:
    """Tests for GET /api/stripe/subscription/status endpoint"""
    
    def test_subscription_status_without_auth(self):
        """Without auth, should return non-active status"""
        response = requests.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data["is_active"] == False
        assert data["status"] == "none"
        print("PASS: Subscription status without auth returns is_active=false")
    
    def test_subscription_status_with_auth(self):
        """With auth, should return subscription status"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Get subscription status
        response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert response.status_code == 200
        
        data = response.json()
        assert "is_active" in data
        assert "status" in data
        # Status should be valid enum value
        valid_statuses = ["trialing", "active", "canceled", "expired", "none"]
        assert data["status"] in valid_statuses, f"Invalid status: {data['status']}"
        print(f"PASS: Subscription status with auth returns valid status: {data['status']}")


class TestStripeCheckout:
    """Tests for POST /api/stripe/checkout endpoint"""
    
    def test_checkout_requires_auth(self):
        """Checkout should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/checkout", json={
            "plan_id": "monthly",
            "origin_url": "https://test.com"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: POST /api/stripe/checkout requires authentication")
    
    def test_checkout_creates_session(self):
        """Checkout should create a Stripe session and return URL"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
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
                print("PASS: User already has subscription, checkout blocked correctly")
                return
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "checkout_url" in data, "Response should contain checkout_url"
        assert "session_id" in data, "Response should contain session_id"
        assert data["checkout_url"].startswith("http"), "checkout_url should be a valid URL"
        assert len(data["session_id"]) > 0, "session_id should not be empty"
        print(f"PASS: Checkout created session: {data['session_id'][:20]}...")
    
    def test_checkout_invalid_plan(self):
        """Checkout with invalid plan should return 400"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200
        
        # Try invalid plan
        response = session.post(f"{BASE_URL}/api/stripe/checkout", json={
            "plan_id": "invalid_plan",
            "origin_url": "https://test.com"
        })
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Checkout with invalid plan returns 400")


class TestStripeCancel:
    """Tests for POST /api/stripe/cancel endpoint"""
    
    def test_cancel_requires_auth(self):
        """Cancel should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/cancel")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: POST /api/stripe/cancel requires authentication")
    
    def test_cancel_without_subscription(self):
        """Cancel without active subscription should return error"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200
        
        # Get current subscription status first
        status_response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        status_data = status_response.json()
        
        if status_data.get("is_active"):
            # User has active subscription - cancel should work
            response = session.post(f"{BASE_URL}/api/stripe/cancel")
            if response.status_code == 200:
                data = response.json()
                assert data.get("success") == True
                print("PASS: Cancel with active subscription succeeds")
                return
        
        # User has no subscription - cancel should fail
        response = session.post(f"{BASE_URL}/api/stripe/cancel")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Cancel without subscription returns 400")


class TestStripeCheckoutStatus:
    """Tests for GET /api/stripe/checkout/status/{session_id} endpoint"""
    
    def test_checkout_status_requires_auth(self):
        """Checkout status should require authentication"""
        response = requests.get(f"{BASE_URL}/api/stripe/checkout/status/fake_session_id")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: GET checkout/status requires authentication")
    
    def test_checkout_status_invalid_session(self):
        """Invalid session ID should return 404"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200
        
        # Try invalid session
        response = session.get(f"{BASE_URL}/api/stripe/checkout/status/fake_session_123")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("PASS: Invalid session ID returns 404")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
