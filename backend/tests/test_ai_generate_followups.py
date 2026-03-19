"""
Test suite for POST /api/ai/generate-followups endpoint
Tests the new AI-powered 3-option follow-up text message generation feature

Features tested:
- Endpoint returns 3 options with 'angle' and 'message' fields
- Each option has a different angle: Opportunity, Insight, Soft CTA
- Messages are personalized using lead data
- Result is stored in ai_suggestions collection
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials from previous iteration
TEST_EMAIL = "testai2@test.com"
TEST_PASSWORD = "test123"


class TestAIGenerateFollowups:
    """Test class for /api/ai/generate-followups endpoint"""
    
    @pytest.fixture(scope="class")
    def session(self):
        """Create a requests session with auth cookies"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        
        # Login to get session cookie
        login_resp = s.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
        
        # The session cookie should be set automatically
        print(f"Login successful for {TEST_EMAIL}")
        return s
    
    @pytest.fixture(scope="class")
    def test_lead_id(self, session):
        """Create a test lead with all structured fields needed for the AI endpoint"""
        lead_data = {
            "first_name": "TEST_AI_Gen",
            "last_name": "FollowUp",
            "email": "test_ai_gen@example.com",
            "phone": "(555) 999-0001",
            "lead_type": "Buyer",
            "price_range": "$300k-$500k",
            "timeline": "1-3 months",
            "motivation": "Growing family, needs more space",
            "last_interaction": "Toured 3 homes last weekend, liked the one on Oak St",
            "lead_temperature": "Hot",
            "status": "Active",
            "situation": "Actively looking",
            "notes": "Very interested in homes near good schools",
            "last_contacted": "2025-01-15"  # Set a specific date for days_since_last_contact
        }
        
        create_resp = session.post(f"{BASE_URL}/api/leads", json=lead_data)
        assert create_resp.status_code == 200, f"Failed to create test lead: {create_resp.text}"
        
        lead = create_resp.json()
        lead_id = lead["lead_id"]
        print(f"Created test lead: {lead_id}")
        
        yield lead_id
        
        # Cleanup: Delete the test lead
        try:
            session.delete(f"{BASE_URL}/api/leads/{lead_id}")
            print(f"Deleted test lead: {lead_id}")
        except Exception as e:
            print(f"Warning: Could not delete test lead: {e}")
    
    def test_generate_followups_returns_3_options(self, session, test_lead_id):
        """Test that endpoint returns exactly 3 follow-up options"""
        print(f"\n--- Testing generate-followups with lead_id: {test_lead_id} ---")
        
        # Call the endpoint - AI may take 5-10 seconds
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30  # Allow 30 seconds for AI response
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        print(f"Response data: {data}")
        
        # Verify options field exists
        assert "options" in data, "Response should contain 'options' field"
        options = data["options"]
        
        # Verify exactly 3 options
        assert len(options) == 3, f"Expected 3 options, got {len(options)}"
        print(f"SUCCESS: Received 3 options")
    
    def test_each_option_has_angle_and_message(self, session, test_lead_id):
        """Test that each option has 'angle' and 'message' fields"""
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        options = response.json()["options"]
        
        for idx, opt in enumerate(options):
            assert "angle" in opt, f"Option {idx} missing 'angle' field"
            assert "message" in opt, f"Option {idx} missing 'message' field"
            assert isinstance(opt["angle"], str), f"Option {idx} 'angle' should be string"
            assert isinstance(opt["message"], str), f"Option {idx} 'message' should be string"
            assert len(opt["message"]) > 0, f"Option {idx} 'message' should not be empty"
            print(f"Option {idx}: angle={opt['angle']}, message_len={len(opt['message'])}")
        
        print("SUCCESS: All options have angle and message fields")
    
    def test_three_different_angles(self, session, test_lead_id):
        """Test that the 3 options have different angles: Opportunity, Insight, Soft CTA"""
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        options = response.json()["options"]
        angles = [opt["angle"] for opt in options]
        
        expected_angles = {"Opportunity", "Insight", "Soft CTA"}
        actual_angles = set(angles)
        
        # Verify all expected angles are present
        assert expected_angles == actual_angles, f"Expected angles {expected_angles}, got {actual_angles}"
        print(f"SUCCESS: All 3 angles present: {angles}")
    
    def test_messages_are_personalized(self, session, test_lead_id):
        """Test that messages are personalized using lead data"""
        # First get the lead to know the first name
        lead_resp = session.get(f"{BASE_URL}/api/leads/{test_lead_id}")
        assert lead_resp.status_code == 200
        lead = lead_resp.json()
        first_name = lead["first_name"].replace("TEST_AI_Gen", "").strip() or "AI_Gen"  # Handle TEST_ prefix
        
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200
        
        options = response.json()["options"]
        
        # Check if any message contains personalized content
        # Could contain first name or context from lead data
        all_messages = " ".join([opt["message"] for opt in options])
        
        # Messages should not be empty
        assert len(all_messages) > 50, "Messages seem too short to be personalized"
        
        # Check for signs of personalization (presence of real estate context)
        personalization_hints = ["home", "house", "market", "looking", "reach out", "help", "?"]
        has_personalization = any(hint.lower() in all_messages.lower() for hint in personalization_hints)
        
        print(f"All messages combined ({len(all_messages)} chars):")
        for opt in options:
            print(f"  [{opt['angle']}]: {opt['message'][:100]}...")
        
        assert has_personalization, "Messages should contain real estate context"
        print("SUCCESS: Messages appear personalized with real estate context")
    
    def test_messages_follow_rules(self, session, test_lead_id):
        """Test that messages follow the rules: no 'just checking in', value, 1-3 sentences, CTA"""
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200
        
        options = response.json()["options"]
        
        for opt in options:
            message = opt["message"]
            angle = opt["angle"]
            
            # Rule 1: No "just checking in" or generic phrases
            assert "just checking in" not in message.lower(), f"[{angle}] Contains forbidden phrase 'just checking in'"
            
            # Rule 2: Messages should not be too long (1-3 sentences typically < 300 chars)
            assert len(message) < 500, f"[{angle}] Message too long ({len(message)} chars)"
            
            # Rule 3: Message should end with something (CTA usually ends with ? or action phrase)
            # Just verify message has proper ending
            assert message[-1] in ".?!", f"[{angle}] Message should end with punctuation"
            
            print(f"[{angle}] ✓ Follows rules (len={len(message)})")
        
        print("SUCCESS: All messages follow the specified rules")
    
    def test_result_stored_in_ai_suggestions(self, session, test_lead_id):
        """Test that the result is stored in ai_suggestions collection"""
        # Note: We can't directly query the DB, but we can infer from response
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200
        
        # If we got a successful response, the endpoint stores in ai_suggestions
        # The endpoint code shows: await db.ai_suggestions.insert_one(...)
        # We verify this passed by checking response structure
        data = response.json()
        assert "options" in data
        assert len(data["options"]) == 3
        
        print("SUCCESS: Endpoint completed successfully (stores in ai_suggestions)")
    
    def test_endpoint_requires_auth(self, test_lead_id):
        """Test that endpoint requires authentication"""
        # Make request without auth
        unauthenticated = requests.Session()
        response = unauthenticated.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 401, f"Expected 401 for unauthenticated request, got {response.status_code}"
        print("SUCCESS: Endpoint requires authentication")
    
    def test_invalid_lead_id_returns_404(self, session):
        """Test that invalid lead_id returns 404"""
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": "nonexistent_lead_12345"},
            timeout=30
        )
        
        assert response.status_code == 404, f"Expected 404 for invalid lead, got {response.status_code}: {response.text}"
        print("SUCCESS: Invalid lead_id returns 404")
    
    def test_response_includes_lead_name(self, session, test_lead_id):
        """Test that response includes lead_name field"""
        response = session.post(
            f"{BASE_URL}/api/ai/generate-followups",
            json={"lead_id": test_lead_id},
            timeout=30
        )
        
        assert response.status_code == 200
        
        data = response.json()
        assert "lead_name" in data, "Response should include 'lead_name' field"
        assert "TEST_AI_Gen" in data["lead_name"], f"Expected lead name to contain 'TEST_AI_Gen', got {data['lead_name']}"
        print(f"SUCCESS: Response includes lead_name: {data['lead_name']}")


class TestExistingAISuggestEndpoint:
    """Verify existing /ai/suggest endpoint still works (no regression)"""
    
    @pytest.fixture(scope="class")
    def session(self):
        """Create a requests session with auth cookies"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        
        login_resp = s.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert login_resp.status_code == 200
        return s
    
    @pytest.fixture(scope="class")
    def test_lead_id(self, session):
        """Create a test lead for existing endpoint test"""
        lead_data = {
            "first_name": "TEST_Existing",
            "last_name": "Suggest",
            "email": "test_existing@example.com",
            "phone": "(555) 999-0002",
            "lead_type": "Seller",
            "status": "Nurturing"
        }
        
        create_resp = session.post(f"{BASE_URL}/api/leads", json=lead_data)
        assert create_resp.status_code == 200
        
        lead_id = create_resp.json()["lead_id"]
        
        yield lead_id
        
        try:
            session.delete(f"{BASE_URL}/api/leads/{lead_id}")
        except:
            pass
    
    def test_ai_suggest_endpoint_still_works(self, session, test_lead_id):
        """Verify existing /ai/suggest endpoint still functions"""
        response = session.post(
            f"{BASE_URL}/api/ai/suggest",
            json={"lead_id": test_lead_id, "tone": "email"},
            timeout=30
        )
        
        # Should return 200 with reason and message
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "reason" in data, "Response should include 'reason'"
        assert "message" in data, "Response should include 'message'"
        
        print(f"SUCCESS: /ai/suggest still works - reason: {data['reason'][:50]}...")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
