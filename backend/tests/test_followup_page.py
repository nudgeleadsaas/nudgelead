"""
Follow-Up Page Feature Tests
Tests for /api/follow-up endpoints that power the follow-up page flow

Endpoints tested:
- GET /api/follow-up?leadId=X&type=email - Get pre-generated draft
- GET /api/follow-up?leadId=X&type=text - Get draft with text mode default
- POST /api/follow-up/{draft_id}/regenerate - Regenerate AI message
- POST /api/follow-up/{draft_id}/mark-sent - Mark follow-up complete
- POST /api/follow-up/{draft_id}/track - Track user events
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com')
BASE_URL = BASE_URL.rstrip('/')

# Test credentials and lead IDs from the review request
TEST_USER_EMAIL = "testai2@test.com"
TEST_USER_PASSWORD = "test123"
TEST_LEAD_WITH_PHONE = "lead_c2f7ece7e09b"  # has email and phone
TEST_LEAD_EMAIL_ONLY = "lead_be3fe4882a38"  # has email only


class TestFollowUpPageBackend:
    """Test suite for Follow-Up Page endpoints"""
    
    @pytest.fixture(scope="class")
    def session(self):
        """Create authenticated session"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        
        # Login to get session
        login_response = s.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        
        if login_response.status_code != 200:
            pytest.skip(f"Login failed: {login_response.status_code}")
        
        return s
    
    # ============ GET /api/follow-up Tests ============
    
    def test_get_followup_draft_email_mode(self, session):
        """GET /api/follow-up?leadId=X&type=email - Returns draft with email type"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify required fields
        assert "draft_id" in data, "Response missing draft_id"
        assert "lead_id" in data, "Response missing lead_id"
        assert "lead_name" in data, "Response missing lead_name"
        assert "ai_message_email" in data, "Response missing ai_message_email"
        assert "ai_message_text" in data, "Response missing ai_message_text"
        assert "ai_reason" in data, "Response missing ai_reason"
        assert "fis_score" in data, "Response missing fis_score"
        assert "message_type" in data, "Response missing message_type"
        
        # Verify message type is email
        assert data["message_type"] == "email", f"Expected email type, got {data['message_type']}"
        
        # Verify lead data
        assert data["lead_id"] == TEST_LEAD_WITH_PHONE
        assert len(data["lead_name"]) > 0, "Lead name should not be empty"
        assert data["lead_email"] is not None, "Lead should have email"
        assert data["lead_phone"] is not None, "Lead should have phone"
        
        # Verify AI messages are not empty
        assert len(data["ai_message_email"]) > 0, "Email draft should not be empty"
        assert len(data["ai_message_text"]) > 0, "Text draft should not be empty"
        
        print(f"✓ GET /api/follow-up with email type works correctly")
        print(f"  Draft ID: {data['draft_id']}")
        print(f"  Lead: {data['lead_name']}")
        print(f"  FIS Score: {data['fis_score']}")
    
    def test_get_followup_draft_text_mode(self, session):
        """GET /api/follow-up?leadId=X&type=text - Returns draft with text type"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "text"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify message type is text
        assert data["message_type"] == "text", f"Expected text type, got {data['message_type']}"
        
        # Verify both message types are returned
        assert "ai_message_email" in data
        assert "ai_message_text" in data
        
        print(f"✓ GET /api/follow-up with text type works correctly")
    
    def test_get_followup_draft_email_only_lead(self, session):
        """GET /api/follow-up for lead with email only (no phone)"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_EMAIL_ONLY, "type": "email"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Lead should have email but no phone
        assert data["lead_email"] is not None, "Lead should have email"
        assert data["lead_phone"] is None, "This lead should NOT have phone"
        
        print(f"✓ GET /api/follow-up works for email-only lead")
        print(f"  Lead: {data['lead_name']} (email only)")
    
    def test_get_followup_draft_invalid_lead(self, session):
        """GET /api/follow-up with invalid lead ID returns 404"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": "invalid_lead_xyz", "type": "email"}
        )
        
        assert response.status_code == 404, f"Expected 404 for invalid lead, got {response.status_code}"
        print(f"✓ Invalid lead ID returns 404")
    
    def test_get_followup_draft_unauthenticated(self):
        """GET /api/follow-up without auth returns 401"""
        response = requests.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print(f"✓ Unauthenticated request returns 401")
    
    def test_get_followup_draft_has_lead_context(self, session):
        """GET /api/follow-up returns lead context information"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify context fields exist
        assert "lead_context" in data, "Response missing lead_context"
        assert "lead_situation" in data, "Response missing lead_situation"
        
        print(f"✓ Response includes lead context")
        print(f"  Context: {data['lead_context']}")
    
    # ============ POST /api/follow-up/{draft_id}/regenerate Tests ============
    
    def test_regenerate_draft(self, session):
        """POST /api/follow-up/{draft_id}/regenerate - Regenerates AI message"""
        # First get a draft
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        assert get_response.status_code == 200
        draft_id = get_response.json()["draft_id"]
        
        # Wait a bit for AI processing (AI regeneration can take a few seconds)
        original_email = get_response.json()["ai_message_email"]
        
        # Regenerate
        response = session.post(f"{BASE_URL}/api/follow-up/{draft_id}/regenerate", json={})
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify response structure
        assert data.get("success") == True, "Response should have success=True"
        assert "ai_message_email" in data, "Response missing ai_message_email"
        assert "ai_message_text" in data, "Response missing ai_message_text"
        assert "ai_message_phone" in data, "Response missing ai_message_phone"
        assert "ai_reason" in data, "Response missing ai_reason"
        
        # Verify messages are not empty
        assert len(data["ai_message_email"]) > 0, "Regenerated email should not be empty"
        assert len(data["ai_message_text"]) > 0, "Regenerated text should not be empty"
        
        print(f"✓ Regenerate draft works correctly")
        print(f"  New email length: {len(data['ai_message_email'])} chars")
    
    def test_regenerate_invalid_draft(self, session):
        """POST /api/follow-up/{draft_id}/regenerate with invalid ID returns 404"""
        response = session.post(f"{BASE_URL}/api/follow-up/invalid_draft_xyz/regenerate", json={})
        
        assert response.status_code == 404, f"Expected 404 for invalid draft, got {response.status_code}"
        print(f"✓ Invalid draft ID returns 404")
    
    # ============ POST /api/follow-up/{draft_id}/track Tests ============
    
    def test_track_event_message_edited(self, session):
        """POST /api/follow-up/{draft_id}/track - Tracks message_edited event"""
        # First get a draft
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        assert get_response.status_code == 200
        draft_id = get_response.json()["draft_id"]
        
        # Track event
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/track",
            params={"event_type": "message_edited"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get("success") == True, "Track should return success=True"
        
        print(f"✓ Track message_edited event works")
    
    def test_track_event_copy_clicked(self, session):
        """POST /api/follow-up/{draft_id}/track - Tracks copy_clicked event"""
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        assert get_response.status_code == 200
        draft_id = get_response.json()["draft_id"]
        
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/track",
            params={"event_type": "copy_clicked"}
        )
        
        assert response.status_code == 200
        assert response.json().get("success") == True
        print(f"✓ Track copy_clicked event works")
    
    def test_track_event_format_switched(self, session):
        """POST /api/follow-up/{draft_id}/track - Tracks format_switched event"""
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        assert get_response.status_code == 200
        draft_id = get_response.json()["draft_id"]
        
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/track",
            params={"event_type": "format_switched"}
        )
        
        assert response.status_code == 200
        assert response.json().get("success") == True
        print(f"✓ Track format_switched event works")
    
    def test_track_invalid_event_type(self, session):
        """POST /api/follow-up/{draft_id}/track with invalid event type returns 400"""
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        assert get_response.status_code == 200
        draft_id = get_response.json()["draft_id"]
        
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/track",
            params={"event_type": "invalid_event"}
        )
        
        assert response.status_code == 400, f"Expected 400 for invalid event, got {response.status_code}"
        print(f"✓ Invalid event type returns 400")
    
    # ============ POST /api/follow-up/{draft_id}/mark-sent Tests ============
    
    def test_mark_sent_email(self, session):
        """POST /api/follow-up/{draft_id}/mark-sent - Marks follow-up as sent via email"""
        # Get a draft for the email-only lead (so we don't affect the phone test lead)
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_EMAIL_ONLY, "type": "email"}
        )
        assert get_response.status_code == 200
        draft = get_response.json()
        draft_id = draft["draft_id"]
        
        # Mark as sent
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/mark-sent",
            json={
                "message_type": "email",
                "edited_message": "Test edited message for email"
            }
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify response structure
        assert data.get("success") == True, "Response should have success=True"
        assert "next_followup_date" in data, "Response missing next_followup_date"
        assert "next_followup_formatted" in data, "Response missing next_followup_formatted"
        assert "lead_name" in data, "Response missing lead_name"
        assert "message" in data, "Response missing message"
        
        # Verify next date format (YYYY-MM-DD)
        assert len(data["next_followup_date"]) == 10, "next_followup_date should be YYYY-MM-DD format"
        
        print(f"✓ Mark as sent (email) works correctly")
        print(f"  Next follow-up: {data['next_followup_formatted']}")
        print(f"  Lead: {data['lead_name']}")
    
    def test_mark_sent_text(self, session):
        """POST /api/follow-up/{draft_id}/mark-sent - Marks follow-up as sent via text"""
        # Get a new draft for the lead with phone
        get_response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "text"}
        )
        assert get_response.status_code == 200
        draft = get_response.json()
        draft_id = draft["draft_id"]
        
        # Mark as sent via text
        response = session.post(
            f"{BASE_URL}/api/follow-up/{draft_id}/mark-sent",
            json={
                "message_type": "text",
                "edited_message": "Test edited text message"
            }
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get("success") == True
        assert "next_followup_date" in data
        
        print(f"✓ Mark as sent (text) works correctly")
    
    def test_mark_sent_invalid_draft(self, session):
        """POST /api/follow-up/{draft_id}/mark-sent with invalid ID returns 404"""
        response = session.post(
            f"{BASE_URL}/api/follow-up/invalid_draft_xyz/mark-sent",
            json={
                "message_type": "email",
                "edited_message": "Test message"
            }
        )
        
        assert response.status_code == 404, f"Expected 404 for invalid draft, got {response.status_code}"
        print(f"✓ Invalid draft ID returns 404")
    
    # ============ FIS Score Verification ============
    
    def test_fis_score_returned(self, session):
        """Verify FIS score is returned in follow-up draft"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "fis_score" in data, "Response should include fis_score"
        assert isinstance(data["fis_score"], (int, float)), "fis_score should be numeric"
        
        print(f"✓ FIS score returned correctly: {data['fis_score']}")
    
    # ============ AI Message Quality Tests ============
    
    def test_ai_message_not_empty_and_reasonable(self, session):
        """Verify AI message is generated and has reasonable content"""
        response = session.get(
            f"{BASE_URL}/api/follow-up",
            params={"leadId": TEST_LEAD_WITH_PHONE, "type": "email"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        email_message = data["ai_message_email"]
        text_message = data["ai_message_text"]
        
        # Verify messages are not empty and have reasonable length
        assert len(email_message) > 50, "Email message should be substantial"
        assert len(text_message) > 10, "Text message should have content"
        
        # Verify AI reason is present
        assert len(data.get("ai_reason", "")) > 0, "AI reason should be provided"
        
        print(f"✓ AI messages generated correctly")
        print(f"  Email length: {len(email_message)} chars")
        print(f"  Text length: {len(text_message)} chars")
        print(f"  Reason: {data.get('ai_reason', '')[:50]}...")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
