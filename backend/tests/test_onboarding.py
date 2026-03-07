"""
Test suite for Onboarding Demo Feature
Tests: onboarding/status, create-demo-leads, complete-demo-session, skip endpoints
Also tests demo lead badge display and auto-deletion when first real lead is added
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestOnboardingEndpoints:
    """Test onboarding API endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Create a fresh test user for each test class"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Create a unique test user
        self.test_email = f"onboardingtest_{uuid.uuid4().hex[:8]}@test.com"
        self.test_password = "test123"
        self.test_name = "Onboarding Test User"
        
        # Register the user
        register_response = self.session.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "name": self.test_name
        })
        
        if register_response.status_code != 200:
            pytest.skip(f"Failed to register test user: {register_response.text}")
        
        self.user_data = register_response.json()
        
        # Store the session cookie/token for authenticated requests
        self.auth_cookies = register_response.cookies.get_dict()
        
        yield
        
        # Cleanup: Try to delete test leads and logout
        try:
            self.session.post(f"{BASE_URL}/api/auth/logout", cookies=self.auth_cookies)
        except:
            pass
    
    def test_onboarding_status_new_user(self):
        """Test GET /api/onboarding/status returns needs_onboarding=True for new user"""
        response = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify response structure
        assert "needs_onboarding" in data, "Missing needs_onboarding field"
        assert "has_demo_leads" in data, "Missing has_demo_leads field"
        assert "demo_lead_count" in data, "Missing demo_lead_count field"
        assert "real_lead_count" in data, "Missing real_lead_count field"
        assert "onboarding_started" in data, "Missing onboarding_started field"
        assert "onboarding_completed" in data, "Missing onboarding_completed field"
        assert "demo_session_completed" in data, "Missing demo_session_completed field"
        assert "show_reminder_banner" in data, "Missing show_reminder_banner field"
        
        # For new user, should need onboarding
        assert data["needs_onboarding"] == True, "New user should need onboarding"
        assert data["has_demo_leads"] == False, "New user should not have demo leads"
        assert data["demo_lead_count"] == 0, "New user should have 0 demo leads"
        assert data["real_lead_count"] == 0, "New user should have 0 real leads"
        
        print(f"✓ Onboarding status for new user correct: needs_onboarding=True")
    
    def test_create_demo_leads_success(self):
        """Test POST /api/onboarding/create-demo-leads creates 3 demo leads"""
        response = self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify response
        assert data.get("created") == True, "Should have created=True"
        assert "leads" in data, "Should include leads array"
        assert len(data["leads"]) == 3, f"Should create 3 demo leads, got {len(data['leads'])}"
        
        # Verify demo leads structure
        demo_leads = data["leads"]
        expected_names = ["Sarah Johnson", "Mike Reynolds", "Lisa Martinez"]
        
        for lead in demo_leads:
            assert lead.get("is_demo") == True, f"Lead should have is_demo=True"
            assert lead.get("lead_id", "").startswith("demo_"), f"Lead ID should start with 'demo_', got {lead.get('lead_id')}"
            full_name = f"{lead.get('first_name')} {lead.get('last_name')}"
            assert full_name in expected_names, f"Unexpected lead name: {full_name}"
        
        print(f"✓ Created 3 demo leads with correct structure")
        
        # Verify onboarding status updated
        status_response = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        )
        status_data = status_response.json()
        
        assert status_data["has_demo_leads"] == True, "Should have demo leads after creation"
        assert status_data["demo_lead_count"] == 3, "Should have 3 demo leads"
        assert status_data["onboarding_started"] == True, "onboarding_started should be True"
        assert status_data["show_reminder_banner"] == True, "Should show reminder banner after starting"
        
        print(f"✓ Onboarding status updated correctly after demo lead creation")
    
    def test_create_demo_leads_already_has_leads(self):
        """Test POST /api/onboarding/create-demo-leads when user already has leads"""
        # First create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        # Try to create again
        response = self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Should not create more leads
        assert data.get("created") == False, "Should not create leads when user already has them"
        assert "already has leads" in data.get("message", "").lower(), f"Message should indicate user already has leads"
        
        print(f"✓ Correctly prevented duplicate demo lead creation")
    
    def test_complete_demo_session(self):
        """Test POST /api/onboarding/complete-demo-session marks session complete"""
        # First create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        # Complete the demo session
        response = self.session.post(
            f"{BASE_URL}/api/onboarding/complete-demo-session",
            json={},
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert data.get("success") == True, "Should return success=True"
        
        print(f"✓ Demo session completion endpoint works")
        
        # Verify status updated
        status_response = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        )
        status_data = status_response.json()
        
        assert status_data["demo_session_completed"] == True, "demo_session_completed should be True"
        assert status_data["show_reminder_banner"] == False, "Should not show reminder banner after completion"
        
        print(f"✓ Onboarding status correctly updated after demo session completion")
    
    def test_skip_onboarding(self):
        """Test POST /api/onboarding/skip removes demo leads and marks complete"""
        # First create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        # Verify demo leads exist
        status_before = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        ).json()
        assert status_before["demo_lead_count"] == 3, "Should have 3 demo leads before skip"
        
        # Skip onboarding
        response = self.session.post(
            f"{BASE_URL}/api/onboarding/skip",
            json={},
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert data.get("success") == True, "Should return success=True"
        
        print(f"✓ Skip onboarding endpoint works")
        
        # Verify demo leads removed and status updated
        status_after = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        ).json()
        
        assert status_after["demo_lead_count"] == 0, "Demo leads should be removed"
        assert status_after["has_demo_leads"] == False, "has_demo_leads should be False"
        assert status_after["onboarding_completed"] == True, "onboarding_completed should be True"
        assert status_after["needs_onboarding"] == False, "Should not need onboarding after skip"
        
        print(f"✓ Demo leads correctly removed and onboarding marked complete after skip")


class TestDemoLeadBehavior:
    """Test demo lead specific behavior"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Create a fresh test user with demo leads"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Create a unique test user
        self.test_email = f"demoleadtest_{uuid.uuid4().hex[:8]}@test.com"
        self.test_password = "test123"
        self.test_name = "Demo Lead Test User"
        
        # Register the user
        register_response = self.session.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "name": self.test_name
        })
        
        if register_response.status_code != 200:
            pytest.skip(f"Failed to register test user: {register_response.text}")
        
        self.auth_cookies = register_response.cookies.get_dict()
        
        yield
        
        try:
            self.session.post(f"{BASE_URL}/api/auth/logout", cookies=self.auth_cookies)
        except:
            pass
    
    def test_demo_leads_have_is_demo_flag(self):
        """Test that demo leads have is_demo=True flag"""
        # Create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        # Get all leads
        response = self.session.get(
            f"{BASE_URL}/api/leads",
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200
        leads = response.json()
        
        assert len(leads) == 3, f"Should have 3 leads, got {len(leads)}"
        
        for lead in leads:
            assert lead.get("is_demo") == True, f"Lead {lead.get('lead_id')} should have is_demo=True"
            assert lead.get("lead_id", "").startswith("demo_"), f"Lead ID should start with 'demo_'"
        
        print(f"✓ All demo leads have is_demo=True and demo_ prefix")
    
    def test_demo_leads_auto_deleted_when_real_lead_added(self):
        """Test that demo leads are auto-deleted when first real lead is added"""
        # Create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        # Verify demo leads exist
        leads_before = self.session.get(
            f"{BASE_URL}/api/leads",
            cookies=self.auth_cookies
        ).json()
        assert len(leads_before) == 3, "Should have 3 demo leads"
        
        # Add a real lead
        real_lead_response = self.session.post(
            f"{BASE_URL}/api/leads",
            json={
                "first_name": "Real",
                "last_name": "Lead",
                "email": "real@example.com",
                "phone": "(555) 999-8888"
            },
            cookies=self.auth_cookies
        )
        
        assert real_lead_response.status_code == 200, f"Failed to create real lead: {real_lead_response.text}"
        real_lead = real_lead_response.json()
        
        # Verify real lead does NOT have demo flag
        assert real_lead.get("is_demo") == False, "Real lead should have is_demo=False"
        assert not real_lead.get("lead_id", "").startswith("demo_"), "Real lead ID should not start with 'demo_'"
        
        print(f"✓ Real lead created with is_demo=False")
        
        # Verify demo leads are gone
        leads_after = self.session.get(
            f"{BASE_URL}/api/leads",
            cookies=self.auth_cookies
        ).json()
        
        assert len(leads_after) == 1, f"Should have only 1 lead (real), got {len(leads_after)}"
        assert leads_after[0].get("is_demo") == False, "Remaining lead should not be demo"
        assert leads_after[0].get("first_name") == "Real", "Remaining lead should be the real one"
        
        print(f"✓ Demo leads auto-deleted when first real lead added")
        
        # Verify onboarding status updated
        status = self.session.get(
            f"{BASE_URL}/api/onboarding/status",
            cookies=self.auth_cookies
        ).json()
        
        assert status["onboarding_completed"] == True, "Onboarding should be completed"
        assert status["demo_lead_count"] == 0, "Demo lead count should be 0"
        assert status["real_lead_count"] == 1, "Real lead count should be 1"
        
        print(f"✓ Onboarding marked complete after adding real lead")


class TestMomentumSessionWithDemoLeads:
    """Test Momentum Session behavior with demo leads"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Create a fresh test user with demo leads"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Create a unique test user
        self.test_email = f"momentumdemo_{uuid.uuid4().hex[:8]}@test.com"
        self.test_password = "test123"
        self.test_name = "Momentum Demo Test"
        
        # Register the user
        register_response = self.session.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "name": self.test_name
        })
        
        if register_response.status_code != 200:
            pytest.skip(f"Failed to register test user: {register_response.text}")
        
        self.auth_cookies = register_response.cookies.get_dict()
        
        # Create demo leads
        self.session.post(
            f"{BASE_URL}/api/onboarding/create-demo-leads",
            json={},
            cookies=self.auth_cookies
        )
        
        yield
        
        try:
            self.session.post(f"{BASE_URL}/api/auth/logout", cookies=self.auth_cookies)
        except:
            pass
    
    def test_momentum_session_includes_demo_leads(self):
        """Test that momentum session includes demo leads with is_demo flag"""
        response = self.session.get(
            f"{BASE_URL}/api/momentum/session",
            cookies=self.auth_cookies
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "leads" in data, "Response should include leads array"
        assert "total_followups" in data, "Response should include total_followups"
        
        # All leads should be demo leads with demo flag
        leads = data.get("leads", [])
        if len(leads) > 0:
            for lead in leads:
                assert lead.get("is_demo") == True or lead.get("lead_id", "").startswith("demo_"), \
                    f"Demo lead should have is_demo=True or demo_ prefix"
            print(f"✓ Momentum session correctly includes {len(leads)} demo leads")
        else:
            print(f"✓ Momentum session returned (no leads with pending followups)")


class TestOnboardingRequiresAuth:
    """Test that onboarding endpoints require authentication"""
    
    def test_onboarding_status_requires_auth(self):
        """Test GET /api/onboarding/status returns 401 without auth"""
        response = requests.get(f"{BASE_URL}/api/onboarding/status")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ GET /api/onboarding/status correctly requires authentication")
    
    def test_create_demo_leads_requires_auth(self):
        """Test POST /api/onboarding/create-demo-leads returns 401 without auth"""
        response = requests.post(f"{BASE_URL}/api/onboarding/create-demo-leads", json={})
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ POST /api/onboarding/create-demo-leads correctly requires authentication")
    
    def test_complete_demo_session_requires_auth(self):
        """Test POST /api/onboarding/complete-demo-session returns 401 without auth"""
        response = requests.post(f"{BASE_URL}/api/onboarding/complete-demo-session", json={})
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ POST /api/onboarding/complete-demo-session correctly requires authentication")
    
    def test_skip_onboarding_requires_auth(self):
        """Test POST /api/onboarding/skip returns 401 without auth"""
        response = requests.post(f"{BASE_URL}/api/onboarding/skip", json={})
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ POST /api/onboarding/skip correctly requires authentication")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
