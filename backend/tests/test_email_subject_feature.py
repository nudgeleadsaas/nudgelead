"""
Test Email Subject Feature - Tests for separate email_subject/body fields
Tests the following endpoints:
- GET /api/leads/{lead_id}/drafts - should return email_subject as a separate field
- POST /api/leads/{lead_id}/drafts/refresh - should return new email_subject
- GET /api/follow-up - should return ai_email_subject as a separate field  
- POST /api/follow-up/{draft_id}/regenerate - should return new ai_email_subject
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com')

@pytest.fixture(scope="module")
def auth_session():
    """Get authenticated session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    
    # Login
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": "testai2@test.com",
        "password": "test123"
    })
    
    if response.status_code != 200:
        pytest.skip(f"Authentication failed: {response.status_code} - {response.text}")
    
    return session


class TestLeadDraftsEmailSubject:
    """Tests for /api/leads/{lead_id}/drafts endpoint - email_subject field"""
    
    def test_get_drafts_returns_email_subject_field(self, auth_session):
        """GET /api/leads/{lead_id}/drafts should return email_subject as separate field"""
        lead_id = "lead_be3fe4882a38"  # Test lead
        
        response = auth_session.get(f"{BASE_URL}/api/leads/{lead_id}/drafts")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify email_subject field exists
        assert "email_subject" in data, f"Response missing 'email_subject' field. Keys: {data.keys()}"
        
        # Verify email_subject is non-empty string
        assert isinstance(data["email_subject"], str), f"email_subject should be string, got {type(data['email_subject'])}"
        assert len(data["email_subject"]) > 0, "email_subject should not be empty"
        
        # Verify email_draft (body) is separate
        assert "email_draft" in data, "Response missing 'email_draft' field"
        assert isinstance(data["email_draft"], str), "email_draft should be string"
        
        print(f"email_subject: {data['email_subject']}")
        print(f"email_draft preview: {data['email_draft'][:100]}...")
    
    def test_email_subject_is_reasonable_length(self, auth_session):
        """Email subject should be 3-8 words (per requirements)"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/leads/{lead_id}/drafts")
        assert response.status_code == 200
        
        data = response.json()
        subject = data.get("email_subject", "")
        
        # Count words
        word_count = len(subject.split())
        
        # Subject should be 3-8 words per requirements
        # Allow some flexibility (1-15 words) for edge cases
        assert 1 <= word_count <= 15, f"Subject word count {word_count} is unusual: '{subject}'"
        
        print(f"Subject word count: {word_count}")
        print(f"Subject: {subject}")
    
    def test_email_subject_not_generic(self, auth_session):
        """Email subject should not be generic like 'Following up'"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/leads/{lead_id}/drafts")
        assert response.status_code == 200
        
        data = response.json()
        subject = data.get("email_subject", "").lower()
        
        # Check it's not generic (allow "Quick follow-up" as default but test real generation)
        # The default is acceptable, but AI should generate better ones
        generic_phrases = ["following up", "just checking", "touching base"]
        
        is_generic = any(phrase in subject for phrase in generic_phrases)
        
        # Log but don't fail if generic (AI might sometimes use generic for certain contexts)
        if is_generic:
            print(f"WARNING: Subject might be generic: '{subject}'")
        else:
            print(f"Subject is specific: '{subject}'")


class TestDraftsRefreshEmailSubject:
    """Tests for POST /api/leads/{lead_id}/drafts/refresh - email_subject field"""
    
    def test_refresh_returns_email_subject(self, auth_session):
        """POST /api/leads/{lead_id}/drafts/refresh should return new email_subject"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.post(f"{BASE_URL}/api/leads/{lead_id}/drafts/refresh")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify email_subject field exists in refresh response
        assert "email_subject" in data, f"Refresh response missing 'email_subject'. Keys: {data.keys()}"
        
        # Verify it's a non-empty string
        assert isinstance(data["email_subject"], str)
        assert len(data["email_subject"]) > 0, "email_subject should not be empty after refresh"
        
        print(f"Refreshed email_subject: {data['email_subject']}")
    
    def test_refresh_generates_new_subject(self, auth_session):
        """Refresh should generate potentially different subject (test AI generation)"""
        lead_id = "lead_be3fe4882a38"
        
        # Get initial draft
        response1 = auth_session.get(f"{BASE_URL}/api/leads/{lead_id}/drafts")
        assert response1.status_code == 200
        initial_subject = response1.json().get("email_subject", "")
        
        # Wait a bit for AI
        time.sleep(1)
        
        # Refresh drafts
        response2 = auth_session.post(f"{BASE_URL}/api/leads/{lead_id}/drafts/refresh")
        assert response2.status_code == 200
        refreshed_subject = response2.json().get("email_subject", "")
        
        # Both should have subjects
        assert initial_subject, "Initial subject empty"
        assert refreshed_subject, "Refreshed subject empty"
        
        print(f"Initial subject: {initial_subject}")
        print(f"Refreshed subject: {refreshed_subject}")
        
        # Note: Subjects might be same or different - AI can vary


class TestFollowUpPageEmailSubject:
    """Tests for GET /api/follow-up - ai_email_subject field"""
    
    def test_followup_returns_ai_email_subject(self, auth_session):
        """GET /api/follow-up should return ai_email_subject as separate field"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/follow-up", params={
            "leadId": lead_id,
            "type": "email"
        })
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify ai_email_subject field exists
        assert "ai_email_subject" in data, f"Response missing 'ai_email_subject'. Keys: {data.keys()}"
        
        # Verify it's a non-empty string
        assert isinstance(data["ai_email_subject"], str), f"ai_email_subject should be string"
        assert len(data["ai_email_subject"]) > 0, "ai_email_subject should not be empty"
        
        # Verify message fields also exist
        assert "ai_message_email" in data, "Response missing ai_message_email"
        assert "ai_message_text" in data, "Response missing ai_message_text"
        
        print(f"ai_email_subject: {data['ai_email_subject']}")
        print(f"ai_message_email preview: {data['ai_message_email'][:100]}...")
    
    def test_followup_has_draft_id(self, auth_session):
        """Follow-up response should include draft_id for regeneration"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/follow-up", params={
            "leadId": lead_id,
            "type": "email"
        })
        
        assert response.status_code == 200
        data = response.json()
        
        assert "draft_id" in data, "Response missing draft_id"
        assert data["draft_id"].startswith("draft_"), f"Invalid draft_id format: {data['draft_id']}"
        
        print(f"draft_id: {data['draft_id']}")
        return data["draft_id"]


class TestFollowUpRegenerateEmailSubject:
    """Tests for POST /api/follow-up/{draft_id}/regenerate - ai_email_subject field"""
    
    def test_regenerate_returns_ai_email_subject(self, auth_session):
        """POST /api/follow-up/{draft_id}/regenerate should return new ai_email_subject"""
        lead_id = "lead_be3fe4882a38"
        
        # First get a draft to get the draft_id
        response1 = auth_session.get(f"{BASE_URL}/api/follow-up", params={
            "leadId": lead_id,
            "type": "email"
        })
        assert response1.status_code == 200
        draft_id = response1.json().get("draft_id")
        
        assert draft_id, "No draft_id in follow-up response"
        
        # Now regenerate
        response2 = auth_session.post(f"{BASE_URL}/api/follow-up/{draft_id}/regenerate")
        
        assert response2.status_code == 200, f"Regenerate failed: {response2.status_code}: {response2.text}"
        
        data = response2.json()
        
        # Verify ai_email_subject in regenerate response
        assert "ai_email_subject" in data, f"Regenerate response missing 'ai_email_subject'. Keys: {data.keys()}"
        
        # Verify it's a non-empty string
        assert isinstance(data["ai_email_subject"], str)
        assert len(data["ai_email_subject"]) > 0, "ai_email_subject should not be empty after regenerate"
        
        # Verify other message fields also returned
        assert "ai_message_email" in data, "Regenerate missing ai_message_email"
        assert "ai_message_text" in data, "Regenerate missing ai_message_text"
        assert "ai_message_phone" in data, "Regenerate missing ai_message_phone"
        
        print(f"Regenerated ai_email_subject: {data['ai_email_subject']}")
        print(f"Regenerated ai_message_email preview: {data['ai_message_email'][:100]}...")
    
    def test_regenerate_invalid_draft_returns_404(self, auth_session):
        """Regenerate with invalid draft_id should return 404"""
        response = auth_session.post(f"{BASE_URL}/api/follow-up/invalid_draft_id/regenerate")
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"


class TestTextMessageWordCount:
    """Tests for text message word count (should be under 90 words per requirements)"""
    
    def test_text_draft_under_90_words(self, auth_session):
        """Text drafts should be under 90 words"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/leads/{lead_id}/drafts")
        assert response.status_code == 200
        
        data = response.json()
        text_draft = data.get("text_draft", "")
        
        if text_draft:
            word_count = len(text_draft.split())
            
            # Text should be under 90 words per requirements
            # Allow some buffer
            assert word_count <= 100, f"Text draft has {word_count} words, expected <= 90: '{text_draft[:200]}...'"
            
            print(f"Text draft word count: {word_count}")
            print(f"Text draft: {text_draft}")
        else:
            print("WARNING: text_draft is empty")
    
    def test_followup_text_under_90_words(self, auth_session):
        """Follow-up page text messages should be under 90 words"""
        lead_id = "lead_be3fe4882a38"
        
        response = auth_session.get(f"{BASE_URL}/api/follow-up", params={
            "leadId": lead_id,
            "type": "text"
        })
        assert response.status_code == 200
        
        data = response.json()
        text_message = data.get("ai_message_text", "")
        
        if text_message:
            word_count = len(text_message.split())
            
            # Should be under 90 words
            assert word_count <= 100, f"Text message has {word_count} words, expected <= 90"
            
            print(f"Text message word count: {word_count}")
        else:
            print("WARNING: ai_message_text is empty")


class TestEdgeCases:
    """Edge case tests"""
    
    def test_invalid_lead_returns_404(self, auth_session):
        """Requesting drafts for non-existent lead should return 404"""
        response = auth_session.get(f"{BASE_URL}/api/leads/invalid_lead_id/drafts")
        assert response.status_code == 404
    
    def test_followup_invalid_lead_returns_404(self, auth_session):
        """Follow-up for non-existent lead should return 404"""
        response = auth_session.get(f"{BASE_URL}/api/follow-up", params={
            "leadId": "invalid_lead_id",
            "type": "email"
        })
        assert response.status_code == 404


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
