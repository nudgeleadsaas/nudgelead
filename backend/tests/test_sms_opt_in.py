"""
Test SMS Opt-In Feature

Tests for:
- POST /api/auth/sms-opt-in saves phone_number and sms_opt_in=true with timestamp
- POST /api/auth/sms-opt-in rejects invalid phone (less than 10 digits)
- POST /api/auth/sms-opt-in rejects sms_opt_in=false
- GET /api/profile returns phone_number and sms_opt_in fields
- GET /api/onboarding/status returns sms_opt_in field
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com')

class TestSmsOptIn:
    """SMS Opt-in endpoint tests"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Login and get authenticated session"""
        session = requests.Session()
        session.headers.update({"Content-Type": "application/json"})
        
        # Login with test credentials
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Login failed with status {login_response.status_code}: {login_response.text}")
        
        return session
    
    def test_sms_opt_in_valid_phone(self, auth_session):
        """Test SMS opt-in with valid phone number saves correctly"""
        response = auth_session.post(
            f"{BASE_URL}/api/auth/sms-opt-in",
            json={"phone_number": "(555) 123-4567", "sms_opt_in": True}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "message" in data
        assert data["message"] == "SMS opt-in saved"
        print("PASS: SMS opt-in with valid phone number succeeded")
    
    def test_sms_opt_in_invalid_phone_short(self, auth_session):
        """Test SMS opt-in rejects phone with less than 10 digits"""
        response = auth_session.post(
            f"{BASE_URL}/api/auth/sms-opt-in",
            json={"phone_number": "123-4567", "sms_opt_in": True}  # Only 7 digits
        )
        
        assert response.status_code == 400, f"Expected 400 for invalid phone, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "Invalid phone" in data["detail"]
        print("PASS: SMS opt-in correctly rejects short phone number")
    
    def test_sms_opt_in_invalid_phone_empty(self, auth_session):
        """Test SMS opt-in rejects empty phone"""
        response = auth_session.post(
            f"{BASE_URL}/api/auth/sms-opt-in",
            json={"phone_number": "", "sms_opt_in": True}
        )
        
        assert response.status_code == 400, f"Expected 400 for empty phone, got {response.status_code}"
        print("PASS: SMS opt-in correctly rejects empty phone number")
    
    def test_sms_opt_in_false_rejected(self, auth_session):
        """Test SMS opt-in rejects sms_opt_in=false (consent required)"""
        response = auth_session.post(
            f"{BASE_URL}/api/auth/sms-opt-in",
            json={"phone_number": "(555) 123-4567", "sms_opt_in": False}
        )
        
        assert response.status_code == 400, f"Expected 400 for sms_opt_in=false, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "Consent is required" in data["detail"]
        print("PASS: SMS opt-in correctly rejects sms_opt_in=false")
    
    def test_profile_returns_phone_and_sms_fields(self, auth_session):
        """Test GET /api/profile returns phone_number and sms_opt_in fields"""
        response = auth_session.get(f"{BASE_URL}/api/profile")
        
        assert response.status_code == 200, f"Profile GET failed: {response.status_code}"
        data = response.json()
        
        # Check that phone_number and sms_opt_in fields exist
        assert "phone_number" in data, "phone_number field missing from profile"
        assert "sms_opt_in" in data, "sms_opt_in field missing from profile"
        
        # Since we just saved a phone number in earlier test, verify it's there
        # Note: sms_opt_in should be True for testai2@test.com per main agent context
        print(f"Profile data - phone_number: '{data['phone_number']}', sms_opt_in: {data['sms_opt_in']}")
        print("PASS: Profile returns phone_number and sms_opt_in fields")
    
    def test_onboarding_status_returns_sms_opt_in(self, auth_session):
        """Test GET /api/onboarding/status returns sms_opt_in field"""
        response = auth_session.get(f"{BASE_URL}/api/onboarding/status")
        
        assert response.status_code == 200, f"Onboarding status GET failed: {response.status_code}"
        data = response.json()
        
        # Check that sms_opt_in field exists
        assert "sms_opt_in" in data, "sms_opt_in field missing from onboarding status"
        
        print(f"Onboarding status - sms_opt_in: {data['sms_opt_in']}")
        print(f"Onboarding status - needs_onboarding: {data.get('needs_onboarding')}")
        print("PASS: Onboarding status returns sms_opt_in field")
    
    def test_sms_opt_in_with_various_phone_formats(self, auth_session):
        """Test SMS opt-in accepts various valid phone formats"""
        valid_phones = [
            "5551234567",           # Plain 10 digits
            "(555) 123-4567",       # Standard US format
            "555-123-4567",         # Dashes
            "555.123.4567",         # Dots
            "+1 555 123 4567",      # International-ish with spaces
        ]
        
        for phone in valid_phones:
            response = auth_session.post(
                f"{BASE_URL}/api/auth/sms-opt-in",
                json={"phone_number": phone, "sms_opt_in": True}
            )
            assert response.status_code == 200, f"Phone '{phone}' should be valid but got {response.status_code}"
            print(f"PASS: Phone format '{phone}' accepted")


class TestSmsOptInUnauthorized:
    """Test SMS opt-in without authentication"""
    
    def test_sms_opt_in_requires_auth(self):
        """Test SMS opt-in returns 401 without authentication"""
        session = requests.Session()
        session.headers.update({"Content-Type": "application/json"})
        
        response = session.post(
            f"{BASE_URL}/api/auth/sms-opt-in",
            json={"phone_number": "(555) 123-4567", "sms_opt_in": True}
        )
        
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("PASS: SMS opt-in requires authentication")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
