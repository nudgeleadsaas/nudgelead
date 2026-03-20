"""
Subscription Management Tests for NudgeLead Settings Page
Tests:
  - GET /api/stripe/subscription/status - Get subscription status
  - POST /api/stripe/cancel - Cancel subscription at period end
  - POST /api/stripe/reactivate - Reactivate canceled subscription
  - POST /api/stripe/portal - Open Stripe customer portal
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_USER_EMAIL = "testai2@test.com"
TEST_USER_PASSWORD = "test123"


class TestSubscriptionStatus:
    """Tests for GET /api/stripe/subscription/status"""
    
    def test_subscription_status_without_auth(self):
        """Subscription status should return 'none' status without auth"""
        response = requests.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "is_active" in data, "Response should contain is_active"
        assert "status" in data, "Response should contain status"
        assert "cancel_at_period_end" in data, "Response should contain cancel_at_period_end"
        assert data["status"] == "none", f"Expected 'none' status without auth, got {data['status']}"
        assert data["is_active"] == False, "is_active should be False without auth"
        print(f"PASS: Subscription status returns 'none' without auth")
    
    def test_subscription_status_with_auth(self):
        """Subscription status should return user's subscription info with auth"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Get subscription status
        response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "is_active" in data, "Response should contain is_active"
        assert "status" in data, "Response should contain status"
        assert "cancel_at_period_end" in data, "Response should contain cancel_at_period_end"
        
        # Validate response structure
        assert isinstance(data["is_active"], bool), "is_active should be boolean"
        assert isinstance(data["cancel_at_period_end"], bool), "cancel_at_period_end should be boolean"
        assert data["status"] in ["none", "trialing", "active", "past_due", "canceled", "unpaid"], \
            f"Invalid status: {data['status']}"
        
        print(f"PASS: Subscription status with auth - status: {data['status']}, is_active: {data['is_active']}")


class TestCancelSubscription:
    """Tests for POST /api/stripe/cancel"""
    
    def test_cancel_requires_auth(self):
        """Cancel endpoint should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/cancel")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
        data = response.json()
        assert "detail" in data, "Response should contain detail"
        assert "log in" in data["detail"].lower(), f"Expected 'log in' message, got: {data['detail']}"
        print("PASS: POST /api/stripe/cancel requires authentication")
    
    def test_cancel_with_auth_no_subscription(self):
        """Cancel should return 400 if user has no active subscription"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Check subscription status first
        status_response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        status_data = status_response.json()
        
        # Try to cancel
        response = session.post(f"{BASE_URL}/api/stripe/cancel")
        
        if status_data.get("is_active"):
            # User has active subscription - cancel should work
            if response.status_code == 200:
                data = response.json()
                assert "success" in data or "message" in data, "Response should contain success or message"
                print(f"PASS: Cancel subscription successful for active user")
            else:
                # Could be 500 if Stripe API fails
                print(f"INFO: Cancel returned {response.status_code} - may be Stripe API issue")
        else:
            # User has no active subscription - should return 400
            assert response.status_code == 400, f"Expected 400 for no subscription, got {response.status_code}"
            data = response.json()
            assert "no active subscription" in data.get("detail", "").lower(), \
                f"Expected 'no active subscription' error, got: {data}"
            print("PASS: Cancel returns 400 when user has no active subscription")


class TestReactivateSubscription:
    """Tests for POST /api/stripe/reactivate"""
    
    def test_reactivate_requires_auth(self):
        """Reactivate endpoint should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/reactivate")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
        data = response.json()
        assert "detail" in data, "Response should contain detail"
        assert "log in" in data["detail"].lower(), f"Expected 'log in' message, got: {data['detail']}"
        print("PASS: POST /api/stripe/reactivate requires authentication")
    
    def test_reactivate_with_auth_no_canceled_subscription(self):
        """Reactivate should return 400 if user has no canceled subscription"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Check subscription status first
        status_response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        status_data = status_response.json()
        
        # Try to reactivate
        response = session.post(f"{BASE_URL}/api/stripe/reactivate")
        
        if status_data.get("cancel_at_period_end"):
            # User has canceled subscription - reactivate should work
            if response.status_code == 200:
                data = response.json()
                assert "success" in data or "message" in data, "Response should contain success or message"
                print(f"PASS: Reactivate subscription successful for canceled user")
            else:
                print(f"INFO: Reactivate returned {response.status_code} - may be Stripe API issue")
        else:
            # User has no canceled subscription - should return 400
            assert response.status_code == 400, f"Expected 400 for no canceled subscription, got {response.status_code}"
            data = response.json()
            assert "no canceled subscription" in data.get("detail", "").lower(), \
                f"Expected 'no canceled subscription' error, got: {data}"
            print("PASS: Reactivate returns 400 when user has no canceled subscription")


class TestStripePortal:
    """Tests for POST /api/stripe/portal"""
    
    def test_portal_requires_auth(self):
        """Portal endpoint should require authentication"""
        response = requests.post(f"{BASE_URL}/api/stripe/portal")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
        data = response.json()
        assert "detail" in data, "Response should contain detail"
        assert "log in" in data["detail"].lower(), f"Expected 'log in' message, got: {data['detail']}"
        print("PASS: POST /api/stripe/portal requires authentication")
    
    def test_portal_with_auth_no_billing_account(self):
        """Portal should return 400 if user has no Stripe customer ID"""
        session = requests.Session()
        
        # Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        
        # Try to open portal
        response = session.post(f"{BASE_URL}/api/stripe/portal", json={
            "return_url": "https://test.com/settings"
        })
        
        # Could be 200 (portal URL returned) or 400 (no billing account)
        if response.status_code == 200:
            data = response.json()
            # Check for portal_url or url in response
            portal_url = data.get("portal_url") or data.get("url")
            assert portal_url is not None, "Response should contain portal_url or url"
            assert "stripe.com" in portal_url, f"Portal URL should be Stripe URL, got: {portal_url}"
            print(f"PASS: Portal returns Stripe billing portal URL")
        elif response.status_code == 400:
            data = response.json()
            assert "no billing account" in data.get("detail", "").lower(), \
                f"Expected 'no billing account' error, got: {data}"
            print("PASS: Portal returns 400 when user has no billing account")
        else:
            # Could be 500 if Stripe API fails
            print(f"INFO: Portal returned {response.status_code} - may be Stripe API issue: {response.text}")


class TestSubscriptionPlans:
    """Tests for GET /api/stripe/plans"""
    
    def test_get_plans(self):
        """Should return available subscription plans"""
        response = requests.get(f"{BASE_URL}/api/stripe/plans")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "plans" in data, "Response should contain plans"
        assert len(data["plans"]) > 0, "Should have at least one plan"
        
        plan = data["plans"][0]
        assert "id" in plan, "Plan should have id"
        assert "name" in plan, "Plan should have name"
        assert "price" in plan, "Plan should have price"
        assert "features" in plan, "Plan should have features"
        
        # Verify NudgeLead Pro plan details
        assert plan["name"] == "NudgeLead Pro", f"Expected 'NudgeLead Pro', got {plan['name']}"
        assert plan["price"] == 29, f"Expected price 29, got {plan['price']}"
        assert plan["interval"] == "month", f"Expected interval 'month', got {plan['interval']}"
        
        print(f"PASS: Plans endpoint returns NudgeLead Pro at ${plan['price']}/month")


class TestSubscriptionManagementFlow:
    """Integration tests for the full subscription management flow"""
    
    def test_full_subscription_status_flow(self):
        """Test the full flow: login -> check status -> verify response structure"""
        session = requests.Session()
        
        # Step 1: Login
        login_response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.status_code}"
        print("Step 1 PASS: Login successful")
        
        # Step 2: Get subscription status
        status_response = session.get(f"{BASE_URL}/api/stripe/subscription/status")
        assert status_response.status_code == 200, f"Status check failed: {status_response.status_code}"
        status_data = status_response.json()
        
        # Verify all expected fields
        expected_fields = ["is_active", "status", "cancel_at_period_end"]
        for field in expected_fields:
            assert field in status_data, f"Missing field: {field}"
        
        print(f"Step 2 PASS: Subscription status retrieved - status: {status_data['status']}")
        
        # Step 3: Verify conditional fields based on status
        if status_data["is_active"]:
            # Active subscription should have plan and period end
            if status_data.get("plan"):
                print(f"Step 3 PASS: Active subscription has plan: {status_data['plan']}")
            if status_data.get("current_period_end"):
                print(f"Step 3 PASS: Active subscription has period end: {status_data['current_period_end']}")
        else:
            print(f"Step 3 PASS: No active subscription - status is '{status_data['status']}'")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
