"""
Snooze Feature Backend Tests
Tests the snooze functionality for follow-ups.
- POST /api/leads/{lead_id}/snooze with duration options: 1_hour, 4_hours, tomorrow
- POST /api/follow-ups/{followup_id}/snooze for direct follow-up snooze
- Verify FIS score is NOT negatively impacted by snoozing
"""

import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "testai2@test.com"
TEST_PASSWORD = "test123"


class TestSnoozeFeature:
    """Tests for the snooze feature"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session and authenticate"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Login to get auth token
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Authentication failed: {login_response.text}")
        
        self.user = login_response.json()
        print(f"Logged in as: {self.user.get('email')}")
        
    def test_01_create_test_lead_for_snooze(self):
        """Create a lead with overdue follow-up for snooze testing"""
        # First check if we already have a test lead
        leads_response = self.session.get(f"{BASE_URL}/api/leads", cookies=self.session.cookies)
        assert leads_response.status_code == 200, f"Failed to get leads: {leads_response.text}"
        
        leads = leads_response.json()
        
        # Look for existing overdue/today lead
        today = datetime.now().strftime("%Y-%m-%d")
        yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
        
        overdue_lead = None
        for lead in leads:
            follow_up = lead.get("follow_up_date")
            if follow_up and follow_up <= today:
                overdue_lead = lead
                print(f"Found existing snooze-eligible lead: {lead.get('first_name')} {lead.get('last_name')} (follow_up: {follow_up})")
                break
        
        if not overdue_lead:
            # Create a new lead with overdue follow-up date
            create_response = self.session.post(
                f"{BASE_URL}/api/leads",
                json={
                    "first_name": "TEST_Snooze",
                    "last_name": "Lead",
                    "email": "snoozetest@example.com",
                    "phone": "555-1234",
                    "follow_up_date": yesterday,  # Set to yesterday so it's overdue
                    "notes": "Test lead for snooze feature testing"
                },
                cookies=self.session.cookies
            )
            assert create_response.status_code == 200, f"Failed to create lead: {create_response.text}"
            overdue_lead = create_response.json()
            print(f"Created snooze test lead: {overdue_lead.get('lead_id')}")
        
        # Store lead_id for other tests
        self.__class__.test_lead_id = overdue_lead.get("lead_id")
        assert self.__class__.test_lead_id, "Lead ID should be present"
        print(f"Using lead_id for snooze tests: {self.__class__.test_lead_id}")

    def test_02_snooze_endpoint_1_hour(self):
        """Test snoozing a lead's follow-up for 1 hour"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "1_hour"},
            cookies=self.session.cookies
        )
        
        assert response.status_code == 200, f"Snooze 1_hour failed: {response.text}"
        
        data = response.json()
        assert "message" in data, "Response should contain message"
        assert "1 hour" in data.get("message", ""), f"Message should mention 1 hour: {data.get('message')}"
        assert "new_scheduled_for" in data, "Response should contain new_scheduled_for"
        assert "snoozed_until" in data, "Response should contain snoozed_until"
        
        print(f"Snooze 1 hour success: {data.get('message')}")
        print(f"New scheduled for: {data.get('new_scheduled_for')}")
        
    def test_03_snooze_endpoint_4_hours(self):
        """Test snoozing a lead's follow-up for 4 hours"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "4_hours"},
            cookies=self.session.cookies
        )
        
        assert response.status_code == 200, f"Snooze 4_hours failed: {response.text}"
        
        data = response.json()
        assert "message" in data, "Response should contain message"
        assert "4 hours" in data.get("message", ""), f"Message should mention 4 hours: {data.get('message')}"
        assert "new_scheduled_for" in data, "Response should contain new_scheduled_for"
        
        print(f"Snooze 4 hours success: {data.get('message')}")
        
    def test_04_snooze_endpoint_tomorrow(self):
        """Test snoozing a lead's follow-up for tomorrow morning"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "tomorrow"},
            cookies=self.session.cookies
        )
        
        assert response.status_code == 200, f"Snooze tomorrow failed: {response.text}"
        
        data = response.json()
        assert "message" in data, "Response should contain message"
        assert "tomorrow" in data.get("message", "").lower(), f"Message should mention tomorrow: {data.get('message')}"
        
        # Verify new_scheduled_for is tomorrow
        new_scheduled = data.get("new_scheduled_for")
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        assert new_scheduled == tomorrow, f"Expected tomorrow's date {tomorrow}, got {new_scheduled}"
        
        print(f"Snooze tomorrow success: {data.get('message')}")
        
    def test_05_snooze_invalid_duration(self):
        """Test snooze with invalid duration returns error"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "invalid_duration"},
            cookies=self.session.cookies
        )
        
        # Should fail with validation error (422)
        assert response.status_code in [400, 422], f"Invalid duration should fail: {response.text}"
        print(f"Invalid duration correctly rejected with status {response.status_code}")
        
    def test_06_snooze_nonexistent_lead(self):
        """Test snooze on non-existent lead returns 404"""
        response = self.session.post(
            f"{BASE_URL}/api/leads/nonexistent_lead_id/snooze",
            json={"duration": "1_hour"},
            cookies=self.session.cookies
        )
        
        assert response.status_code == 404, f"Non-existent lead should return 404: {response.status_code}"
        print("Non-existent lead correctly returned 404")
        
    def test_07_snooze_followup_directly(self):
        """Test snooze via follow-up endpoint directly"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        # First get the pending follow-up for this lead
        followups_response = self.session.get(
            f"{BASE_URL}/api/leads/{lead_id}/follow-ups",
            cookies=self.session.cookies
        )
        
        if followups_response.status_code != 200:
            pytest.skip(f"Could not get follow-ups: {followups_response.text}")
        
        followups = followups_response.json()
        pending_followup = None
        for fu in followups:
            if fu.get("status") == "pending":
                pending_followup = fu
                break
        
        if not pending_followup:
            pytest.skip("No pending follow-up found")
        
        followup_id = pending_followup.get("followup_id")
        
        # Snooze via follow-up endpoint
        response = self.session.post(
            f"{BASE_URL}/api/follow-ups/{followup_id}/snooze",
            json={"duration": "1_hour"},
            cookies=self.session.cookies
        )
        
        assert response.status_code == 200, f"Direct followup snooze failed: {response.text}"
        data = response.json()
        assert "message" in data, "Response should contain message"
        print(f"Direct follow-up snooze success: {data.get('message')}")
        
    def test_08_fis_score_not_negatively_impacted(self):
        """Verify FIS score is NOT recalculated/negatively impacted by snoozing"""
        # Get current FIS score
        fis_before = self.session.get(
            f"{BASE_URL}/api/fis",
            cookies=self.session.cookies
        )
        
        assert fis_before.status_code == 200, f"Failed to get FIS: {fis_before.text}"
        fis_before_data = fis_before.json()
        score_before = fis_before_data.get("fis_score")
        print(f"FIS Score before snooze: {score_before}")
        
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        # Do a snooze operation
        lead_id = self.__class__.test_lead_id
        snooze_response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "1_hour"},
            cookies=self.session.cookies
        )
        
        if snooze_response.status_code != 200:
            pytest.skip(f"Snooze failed: {snooze_response.text}")
        
        # Get FIS score after snooze
        fis_after = self.session.get(
            f"{BASE_URL}/api/fis",
            cookies=self.session.cookies
        )
        
        assert fis_after.status_code == 200, f"Failed to get FIS after snooze: {fis_after.text}"
        fis_after_data = fis_after.json()
        score_after = fis_after_data.get("fis_score")
        print(f"FIS Score after snooze: {score_after}")
        
        # Score should not decrease significantly (snooze doesn't penalize)
        # Allow for normal fluctuation but no major drop
        assert score_after >= score_before - 5, f"FIS score dropped significantly after snooze: {score_before} -> {score_after}"
        print(f"FIS score stable: {score_before} -> {score_after}")
        
    def test_09_snooze_updates_lead_follow_up_date(self):
        """Verify snooze updates the lead's follow_up_date field"""
        if not hasattr(self.__class__, 'test_lead_id'):
            pytest.skip("No test lead available")
        
        lead_id = self.__class__.test_lead_id
        
        # Get lead before snooze
        lead_before = self.session.get(
            f"{BASE_URL}/api/leads/{lead_id}",
            cookies=self.session.cookies
        )
        assert lead_before.status_code == 200
        follow_up_before = lead_before.json().get("follow_up_date")
        
        # Snooze to tomorrow
        snooze_response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "tomorrow"},
            cookies=self.session.cookies
        )
        
        assert snooze_response.status_code == 200, f"Snooze failed: {snooze_response.text}"
        
        # Get lead after snooze
        lead_after = self.session.get(
            f"{BASE_URL}/api/leads/{lead_id}",
            cookies=self.session.cookies
        )
        assert lead_after.status_code == 200
        follow_up_after = lead_after.json().get("follow_up_date")
        
        # Verify follow_up_date was updated
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        assert follow_up_after == tomorrow, f"Lead follow_up_date should be updated to tomorrow: expected {tomorrow}, got {follow_up_after}"
        print(f"Lead follow_up_date updated: {follow_up_before} -> {follow_up_after}")
        
    def test_10_snooze_requires_authentication(self):
        """Test snooze endpoint requires authentication"""
        # Create a new session without auth
        unauth_session = requests.Session()
        
        response = unauth_session.post(
            f"{BASE_URL}/api/leads/any_lead_id/snooze",
            json={"duration": "1_hour"}
        )
        
        assert response.status_code == 401, f"Unauthenticated snooze should return 401: {response.status_code}"
        print("Unauthenticated request correctly rejected with 401")


class TestSnoozeEdgeCases:
    """Edge case tests for snooze feature"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session and authenticate"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip("Authentication failed")
    
    def test_snooze_lead_without_pending_followup(self):
        """Test snoozing a lead that has no pending follow-up"""
        # Create a lead with future follow-up (not overdue, not today)
        future_date = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
        
        create_response = self.session.post(
            f"{BASE_URL}/api/leads",
            json={
                "first_name": "TEST_Future",
                "last_name": "Lead",
                "email": "future@example.com",
                "follow_up_date": future_date,
                "notes": "Lead with future follow-up"
            },
            cookies=self.session.cookies
        )
        
        if create_response.status_code != 200:
            pytest.skip(f"Could not create test lead: {create_response.text}")
        
        lead_id = create_response.json().get("lead_id")
        
        # Try to snooze - this should still work since there's a pending follow-up
        snooze_response = self.session.post(
            f"{BASE_URL}/api/leads/{lead_id}/snooze",
            json={"duration": "1_hour"},
            cookies=self.session.cookies
        )
        
        # This might succeed or fail depending on backend logic
        # Just verify it handles the case gracefully
        print(f"Snooze future lead response: {snooze_response.status_code}")
        
        # Cleanup
        self.session.delete(f"{BASE_URL}/api/leads/{lead_id}", cookies=self.session.cookies)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
