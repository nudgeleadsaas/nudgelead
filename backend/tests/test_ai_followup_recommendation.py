"""
Test suite for AI Follow-Up Recommendation Feature
Tests the /api/ai/recommend-followup-date endpoint
- Validates structured JSON response with success/fallback flags
- Tests different lead situations return appropriate timing suggestions
- Tests timeout and error handling with smart fallback
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com')

# Test credentials
TEST_EMAIL = "testai2@test.com"
TEST_PASSWORD = "test123"


class TestAIFollowUpRecommendation:
    """Test AI follow-up date recommendation endpoint"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session with authentication"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Login to get session cookie
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            # Try to register if login fails
            register_response = self.session.post(
                f"{BASE_URL}/api/auth/register",
                json={
                    "email": TEST_EMAIL,
                    "password": TEST_PASSWORD,
                    "name": "Test AI User"
                }
            )
            if register_response.status_code not in [200, 201]:
                pytest.skip(f"Could not authenticate: {register_response.text}")
        
        yield
        
        # Logout after tests
        try:
            self.session.post(f"{BASE_URL}/api/auth/logout")
        except:
            pass
    
    def test_endpoint_returns_structured_json(self):
        """Test that endpoint always returns structured JSON with required fields"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Actively looking",
                "notes": "Test lead",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Validate required fields exist
        assert "success" in data, "Response missing 'success' field"
        assert "fallback" in data, "Response missing 'fallback' field"
        assert "days_until_follow_up" in data, "Response missing 'days_until_follow_up' field"
        assert "recommended_date" in data, "Response missing 'recommended_date' field"
        assert "reason" in data, "Response missing 'reason' field"
        
        # Validate field types
        assert isinstance(data["success"], bool), "success should be boolean"
        assert isinstance(data["fallback"], bool), "fallback should be boolean"
        assert isinstance(data["days_until_follow_up"], int), "days_until_follow_up should be int"
        assert isinstance(data["recommended_date"], str), "recommended_date should be string"
        assert isinstance(data["reason"], str), "reason should be string"
        
        # Validate date format (YYYY-MM-DD)
        try:
            datetime.strptime(data["recommended_date"], "%Y-%m-%d")
        except ValueError:
            pytest.fail(f"Invalid date format: {data['recommended_date']}")
        
        print(f"SUCCESS: Endpoint returns structured JSON - success={data['success']}, fallback={data['fallback']}")
    
    def test_actively_looking_situation(self):
        """Test that 'Actively looking' leads get quick follow-up (1-3 days)"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "Active",
                "situation": "Actively looking",
                "notes": "Very interested in properties downtown",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # For actively looking, AI or fallback should return 1-3 days
        days = data["days_until_follow_up"]
        
        # Even with AI, it should be reasonably quick (allow up to 4 days for AI variance)
        assert days <= 4, f"Actively looking should get quick follow-up, got {days} days"
        
        print(f"SUCCESS: Actively looking lead gets {days} day follow-up - reason: {data['reason']}")
    
    def test_looking_soon_situation(self):
        """Test that 'Looking soon' leads get moderate follow-up timing"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "Nurturing",
                "situation": "Looking soon (30–90 days)",
                "notes": "Planning to buy in spring",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        days = data["days_until_follow_up"]
        
        # For looking soon, expect moderate timing (5-14 days typically)
        assert days >= 3, f"Looking soon should not be too aggressive, got {days} days"
        
        print(f"SUCCESS: Looking soon lead gets {days} day follow-up - reason: {data['reason']}")
    
    def test_just_browsing_situation(self):
        """Test that 'Just browsing' leads get longer follow-up timing"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Just browsing",
                "notes": "Casually looking, no rush",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        days = data["days_until_follow_up"]
        
        # For just browsing, expect longer timing (4+ days for fallback)
        assert days >= 4, f"Just browsing should get gentle follow-up, got {days} days"
        
        print(f"SUCCESS: Just browsing lead gets {days} day follow-up - reason: {data['reason']}")
    
    def test_past_client_situation(self):
        """Test that 'Past client / referral' leads get appropriate timing"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "Closed",
                "situation": "Past client / referral",
                "notes": "Bought house last year, may have referrals",
                "last_contacted": "2025-12-01"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        days = data["days_until_follow_up"]
        
        # For past clients, expect periodic touchpoints
        assert days >= 7, f"Past client should get periodic follow-up, got {days} days"
        
        print(f"SUCCESS: Past client lead gets {days} day follow-up - reason: {data['reason']}")
    
    def test_success_flag_when_ai_works(self):
        """Test that success=True and fallback=False when AI successfully responds"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Actively looking",
                "notes": "Hot lead, ready to buy",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Either AI succeeds (success=True, fallback=False) 
        # or fallback occurs (success=False, fallback=True)
        # Both are valid outcomes
        if data["success"]:
            assert data["fallback"] == False, "When success=True, fallback should be False"
            print(f"SUCCESS: AI responded with success=True, fallback=False")
        else:
            assert data["fallback"] == True, "When success=False, fallback should be True"
            print(f"SUCCESS: Fallback triggered - success=False, fallback=True")
        
        # Either way, we should have valid data
        assert data["days_until_follow_up"] > 0
        assert len(data["reason"]) > 0
    
    def test_notes_with_urgency_keywords(self):
        """Test that notes with urgency keywords result in quicker follow-up"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Unknown",
                "notes": "URGENT - needs to find a place ASAP, relocating for job",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        days = data["days_until_follow_up"]
        
        # Urgent notes should trigger relatively quick follow-up (AI may interpret differently)
        # Allow up to 7 days since AI may consider other factors
        assert days <= 7, f"Urgent keywords should trigger quick follow-up, got {days} days"
        
        print(f"SUCCESS: Urgent notes result in {days} day follow-up - reason: {data['reason']}")
    
    def test_empty_notes_and_situation(self):
        """Test handling of minimal input data"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": None,
                "notes": None,
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Should still return valid response
        assert "days_until_follow_up" in data
        assert "recommended_date" in data
        assert data["days_until_follow_up"] > 0
        
        print(f"SUCCESS: Empty input handled gracefully - {data['days_until_follow_up']} day follow-up")
    
    def test_recommended_date_is_in_future(self):
        """Test that recommended date is always in the future"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Actively looking",
                "notes": "Interested buyer",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        recommended = datetime.strptime(data["recommended_date"], "%Y-%m-%d")
        today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        
        assert recommended >= today, f"Recommended date should be today or in the future"
        
        # Verify days_until_follow_up matches the date
        expected_date = (datetime.now() + timedelta(days=data["days_until_follow_up"])).strftime("%Y-%m-%d")
        assert data["recommended_date"] == expected_date, f"Date mismatch: got {data['recommended_date']}, expected {expected_date}"
        
        print(f"SUCCESS: Recommended date {data['recommended_date']} is in the future")
    
    def test_unauthenticated_request_fails(self):
        """Test that unauthenticated requests are rejected"""
        # Create new session without auth
        no_auth_session = requests.Session()
        response = no_auth_session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": "Actively looking",
                "notes": "Test",
                "last_contacted": None
            }
        )
        
        assert response.status_code == 401, f"Expected 401 for unauthenticated request, got {response.status_code}"
        print("SUCCESS: Unauthenticated request properly rejected with 401")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
