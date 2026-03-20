"""
Test suite for Temperature-First Smart Follow-up Date Recommendation Logic
Tests the updated /api/ai/recommend-followup-date endpoint
- HOT leads: 0 days→1 day, 1-2 days→immediate, ≥3 days→immediate
- WARM leads: 0-2→2-3 days, 3-5→1-2 days, ≥6→immediate
- COLD leads: 7-14 days periodic, ≥14→immediate
- Modifiers: high-intent interactions, ASAP/1-3 months timeline
- Urgency levels: Immediate/Soon/Standard
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com')
TODAY = datetime.now().strftime("%Y-%m-%d")

# Test credentials
TEST_EMAIL = "testai2@test.com"
TEST_PASSWORD = "test123"


def date_n_days_ago(n: int) -> str:
    """Return date string for n days ago in YYYY-MM-DD format"""
    return (datetime.now() - timedelta(days=n)).strftime("%Y-%m-%d")


def expected_date_in_n_days(n: int) -> str:
    """Return expected follow-up date n days from today"""
    return (datetime.now() + timedelta(days=n)).strftime("%Y-%m-%d")


class TestHotLeadRecommendation:
    """Test HOT lead follow-up recommendations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session with authentication"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_hot_lead_0_days_returns_1_day_soon(self):
        """HOT lead contacted today (0 days) → days=1, urgency=Soon"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": TODAY,
                "situation": "Actively looking"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 1, f"HOT 0 days should return 1 day, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Soon", f"HOT 0 days should be 'Soon', got {data['urgency']}"
        assert data["recommended_date"] == expected_date_in_n_days(1)
        assert "reason" in data and len(data["reason"]) > 0
        print(f"PASS: Hot lead 0 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_hot_lead_1_day_returns_immediate(self):
        """HOT lead contacted 1 day ago → days=0, urgency=Immediate"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": date_n_days_ago(1),
                "situation": "Actively looking"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 0, f"HOT 1 day should return 0, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Immediate", f"HOT 1 day should be 'Immediate', got {data['urgency']}"
        print(f"PASS: Hot lead 1 day → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_hot_lead_2_days_returns_immediate(self):
        """HOT lead contacted 2 days ago → days=0, urgency=Immediate"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": date_n_days_ago(2),
                "situation": "Actively looking"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 0, f"HOT 2 days should return 0, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Immediate", f"HOT 2 days should be 'Immediate', got {data['urgency']}"
        print(f"PASS: Hot lead 2 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_hot_lead_5_days_returns_immediate(self):
        """HOT lead contacted 5 days ago (≥3) → days=0, urgency=Immediate"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": date_n_days_ago(5),
                "situation": "Actively looking"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 0, f"HOT 5 days should return 0, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Immediate", f"HOT 5 days should be 'Immediate', got {data['urgency']}"
        print(f"PASS: Hot lead 5 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_hot_lead_case_insensitive(self):
        """HOT temperature should work case-insensitive (hot, HOT, Hot)"""
        for temp in ["hot", "HOT", "Hot"]:
            response = self.session.post(
                f"{BASE_URL}/api/ai/recommend-followup-date",
                json={
                    "lead_temperature": temp,
                    "last_contacted": TODAY,
                }
            )
            assert response.status_code == 200
            data = response.json()
            assert data["days_until_follow_up"] == 1, f"Temperature '{temp}' should work"
        print("PASS: Hot temperature case insensitive")


class TestWarmLeadRecommendation:
    """Test WARM lead follow-up recommendations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_warm_lead_0_days_returns_standard(self):
        """WARM lead contacted today (0 days) → days=2, urgency=Standard"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": TODAY
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # 0-2 days → 2 days, Standard
        assert data["days_until_follow_up"] == 2, f"WARM 0 days should return 2, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Standard", f"WARM 0 days should be 'Standard', got {data['urgency']}"
        print(f"PASS: Warm lead 0 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_warm_lead_1_day_returns_standard(self):
        """WARM lead contacted 1 day ago → days=2, urgency=Standard"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": date_n_days_ago(1)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 2, f"WARM 1 day should return 2, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Standard", f"WARM 1 day should be 'Standard', got {data['urgency']}"
        print(f"PASS: Warm lead 1 day → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_warm_lead_4_days_returns_soon(self):
        """WARM lead contacted 4 days ago (3-5 range) → days=1, urgency=Soon"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": date_n_days_ago(4)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 1, f"WARM 4 days should return 1, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Soon", f"WARM 4 days should be 'Soon', got {data['urgency']}"
        print(f"PASS: Warm lead 4 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_warm_lead_8_days_returns_immediate(self):
        """WARM lead contacted 8 days ago (≥6) → days=0, urgency=Immediate"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": date_n_days_ago(8)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 0, f"WARM 8 days should return 0, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Immediate", f"WARM 8 days should be 'Immediate', got {data['urgency']}"
        print(f"PASS: Warm lead 8 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")


class TestColdLeadRecommendation:
    """Test COLD lead follow-up recommendations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_cold_lead_5_days_returns_7_standard(self):
        """COLD lead contacted 5 days ago (<14) → days=7, urgency=Standard"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Cold",
                "last_contacted": date_n_days_ago(5)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 7, f"COLD 5 days should return 7, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Standard", f"COLD 5 days should be 'Standard', got {data['urgency']}"
        print(f"PASS: Cold lead 5 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_cold_lead_20_days_returns_immediate(self):
        """COLD lead contacted 20 days ago (≥14) → days=0, urgency=Immediate"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Cold",
                "last_contacted": date_n_days_ago(20)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 0, f"COLD 20 days should return 0, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Immediate", f"COLD 20 days should be 'Immediate', got {data['urgency']}"
        print(f"PASS: Cold lead 20 days → days={data['days_until_follow_up']}, urgency={data['urgency']}")


class TestModifiers:
    """Test modifier adjustments (high-intent, timeline)"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_high_intent_reduces_days(self):
        """High-intent interaction should reduce follow-up days"""
        # Warm lead 0-2 days normally returns 2 days
        # With high intent keyword, should be reduced by 1-2 days
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": TODAY,
                "last_interaction": "Toured the house and loved the kitchen"  # high-intent keyword
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Should be reduced from 2 to 0 or 1
        assert data["days_until_follow_up"] <= 1, f"High-intent should reduce days, got {data['days_until_follow_up']}"
        assert "high-intent" in data["reason"].lower() or "toured" in data["reason"].lower() or "moved up" in data["reason"].lower()
        print(f"PASS: High-intent modifier → days={data['days_until_follow_up']}, reason contains modifier note")
    
    def test_showing_keyword_triggers_high_intent(self):
        """'showing' keyword should trigger high-intent adjustment"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Cold",
                "last_contacted": date_n_days_ago(5),  # normally 7 days
                "last_interaction": "Scheduled a showing for next week"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Cold 5 days normally = 7 days, with showing keyword should be reduced
        assert data["days_until_follow_up"] < 7, f"Showing keyword should reduce days from 7, got {data['days_until_follow_up']}"
        print(f"PASS: 'showing' keyword reduces days to {data['days_until_follow_up']}")
    
    def test_asap_timeline_reduces_days(self):
        """ASAP timeline should reduce follow-up by 1 day"""
        # Warm lead normally returns 3 days without specific last_contacted
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "timeline": "ASAP"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Warm without last_contacted = 3 days, with ASAP should be 2
        assert data["days_until_follow_up"] <= 2, f"ASAP timeline should reduce days, got {data['days_until_follow_up']}"
        assert "ASAP" in data["reason"] or "timeline" in data["reason"].lower()
        print(f"PASS: ASAP timeline → days={data['days_until_follow_up']}")
    
    def test_1_3_months_timeline_reduces_days(self):
        """1-3 months timeline should reduce follow-up by 1 day"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "timeline": "1-3 months"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] <= 2, f"1-3 months timeline should reduce days, got {data['days_until_follow_up']}"
        print(f"PASS: 1-3 months timeline → days={data['days_until_follow_up']}")


class TestFallbackLogic:
    """Test fallback to situation-based logic when no temperature"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_no_temperature_uses_situation_actively_looking(self):
        """No temperature + Actively looking situation → 2 days, Soon"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "situation": "Actively looking",
                "last_contacted": date_n_days_ago(1)  # is_after_contact = True
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 2, f"No temp + active should return 2, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Soon", f"No temp + active should be 'Soon', got {data['urgency']}"
        print(f"PASS: No temp + Actively looking → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_no_temperature_uses_situation_just_browsing(self):
        """No temperature + Just browsing situation → 10 days, Standard"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "situation": "Just browsing",
                "last_contacted": date_n_days_ago(1)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 10, f"No temp + browsing should return 10, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Standard", f"No temp + browsing should be 'Standard', got {data['urgency']}"
        print(f"PASS: No temp + Just browsing → days={data['days_until_follow_up']}, urgency={data['urgency']}")
    
    def test_no_temperature_no_contact_new_lead(self):
        """No temperature + no last_contacted → 3 days, Standard (new lead)"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "status": "New",
                "situation": None,
                "last_contacted": None
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["days_until_follow_up"] == 3, f"New lead no temp should return 3, got {data['days_until_follow_up']}"
        assert data["urgency"] == "Standard", f"New lead should be 'Standard', got {data['urgency']}"
        print(f"PASS: New lead no temp → days={data['days_until_follow_up']}, urgency={data['urgency']}")


class TestResponseStructure:
    """Test response structure and field validation"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Could not authenticate: {login_response.text}")
        
        yield
        self.session.post(f"{BASE_URL}/api/auth/logout")
    
    def test_response_contains_all_required_fields(self):
        """Response must contain: success, fallback, days_until_follow_up, recommended_date, reason, urgency"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": TODAY
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        required_fields = ["success", "fallback", "days_until_follow_up", "recommended_date", "reason", "urgency"]
        for field in required_fields:
            assert field in data, f"Response missing required field: {field}"
        
        # Type validation
        assert isinstance(data["success"], bool)
        assert isinstance(data["fallback"], bool)
        assert isinstance(data["days_until_follow_up"], int)
        assert isinstance(data["recommended_date"], str)
        assert isinstance(data["reason"], str)
        assert isinstance(data["urgency"], str)
        
        # Urgency must be one of the expected values
        assert data["urgency"] in ["Immediate", "Soon", "Standard"], f"Invalid urgency: {data['urgency']}"
        
        print("PASS: Response contains all required fields with correct types")
    
    def test_reason_is_contextual(self):
        """Reason field should contain contextual explanation"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": date_n_days_ago(5)
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Reason should mention lead temperature or days
        reason_lower = data["reason"].lower()
        assert "hot" in reason_lower or "day" in reason_lower, f"Reason should be contextual: {data['reason']}"
        assert len(data["reason"]) > 20, "Reason should be descriptive"
        print(f"PASS: Reason is contextual: {data['reason'][:60]}...")
    
    def test_recommended_date_matches_days(self):
        """recommended_date should be exactly days_until_follow_up from today"""
        response = self.session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Warm",
                "last_contacted": date_n_days_ago(4)  # Should return 1 day
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        expected = expected_date_in_n_days(data["days_until_follow_up"])
        assert data["recommended_date"] == expected, f"Date mismatch: got {data['recommended_date']}, expected {expected}"
        print(f"PASS: recommended_date matches days_until_follow_up")


class TestAuthentication:
    """Test authentication requirements"""
    
    def test_unauthenticated_request_returns_401(self):
        """Endpoint requires authentication"""
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/ai/recommend-followup-date",
            json={
                "lead_temperature": "Hot",
                "last_contacted": TODAY
            }
        )
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Unauthenticated request returns 401")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
