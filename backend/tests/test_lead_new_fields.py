"""
Test new lead fields for smarter AI-generated follow-ups:
- lead_type (Buyer/Seller/Investor)
- price_range (text)
- timeline (ASAP/1-3 months/3-6 months/6+ months/Just browsing)
- motivation (text)
- last_interaction (text)
- lead_temperature (Hot/Warm/Cold)
- days_since_last_contact (computed field in responses)
"""

import pytest
import requests
import os
import uuid
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com').rstrip('/')


class TestLeadNewFields:
    """Test CRUD operations for new lead fields"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup: Login and get auth cookies"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Login with test credentials
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"}
        )
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        
        # Store created lead IDs for cleanup
        self.created_leads = []
        
        yield
        
        # Cleanup: Delete test leads
        for lead_id in self.created_leads:
            try:
                self.session.delete(f"{BASE_URL}/api/leads/{lead_id}")
            except:
                pass
    
    def test_create_lead_with_all_new_fields(self):
        """Test POST /api/leads with all new fields"""
        test_uuid = uuid.uuid4().hex[:8]
        payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "NewFieldsTest",
            "email": f"test_{test_uuid}@example.com",
            "phone": "(555) 111-2222",
            "notes": "Testing new fields",
            "status": "New",
            "lead_type": "Buyer",
            "price_range": "$400k-$550k",
            "timeline": "1-3 months",
            "motivation": "Growing family, needs more space",
            "last_interaction": "Toured 3 homes last weekend",
            "lead_temperature": "Hot"
        }
        
        response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
        assert response.status_code == 200, f"Create lead failed: {response.text}"
        
        data = response.json()
        self.created_leads.append(data["lead_id"])
        
        # Verify all new fields are returned
        assert data["lead_type"] == "Buyer", "lead_type not returned correctly"
        assert data["price_range"] == "$400k-$550k", "price_range not returned correctly"
        assert data["timeline"] == "1-3 months", "timeline not returned correctly"
        assert data["motivation"] == "Growing family, needs more space", "motivation not returned correctly"
        assert data["last_interaction"] == "Toured 3 homes last weekend", "last_interaction not returned correctly"
        assert data["lead_temperature"] == "Hot", "lead_temperature not returned correctly"
        
        print("✅ POST /api/leads with new fields - PASSED")
    
    def test_create_lead_without_new_fields_backwards_compatible(self):
        """Test POST /api/leads without new fields (backwards compatibility)"""
        test_uuid = uuid.uuid4().hex[:8]
        payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "BackwardsCompat",
            "email": f"test_{test_uuid}@example.com",
            "status": "New"
        }
        
        response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
        assert response.status_code == 200, f"Create lead failed: {response.text}"
        
        data = response.json()
        self.created_leads.append(data["lead_id"])
        
        # New fields should be None/null
        assert data.get("lead_type") is None, "lead_type should be None for backwards compat"
        assert data.get("price_range") is None, "price_range should be None for backwards compat"
        assert data.get("timeline") is None, "timeline should be None for backwards compat"
        assert data.get("motivation") is None, "motivation should be None for backwards compat"
        assert data.get("last_interaction") is None, "last_interaction should be None for backwards compat"
        assert data.get("lead_temperature") is None, "lead_temperature should be None for backwards compat"
        
        print("✅ POST /api/leads backwards compatible (without new fields) - PASSED")
    
    def test_update_lead_with_new_fields(self):
        """Test PUT /api/leads/{lead_id} updates new fields"""
        # First create a lead
        test_uuid = uuid.uuid4().hex[:8]
        create_payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "UpdateTest",
            "email": f"test_{test_uuid}@example.com",
            "status": "New"
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/leads", json=create_payload)
        assert create_response.status_code == 200
        lead_id = create_response.json()["lead_id"]
        self.created_leads.append(lead_id)
        
        # Update with new fields
        update_payload = {
            "lead_type": "Seller",
            "price_range": "$600k-$750k",
            "timeline": "3-6 months",
            "motivation": "Downsizing after kids moved out",
            "last_interaction": "Phone call, asked about market conditions",
            "lead_temperature": "Warm"
        }
        
        update_response = self.session.put(f"{BASE_URL}/api/leads/{lead_id}", json=update_payload)
        assert update_response.status_code == 200, f"Update failed: {update_response.text}"
        
        data = update_response.json()
        
        # Verify updates
        assert data["lead_type"] == "Seller", "lead_type not updated"
        assert data["price_range"] == "$600k-$750k", "price_range not updated"
        assert data["timeline"] == "3-6 months", "timeline not updated"
        assert data["motivation"] == "Downsizing after kids moved out", "motivation not updated"
        assert data["last_interaction"] == "Phone call, asked about market conditions", "last_interaction not updated"
        assert data["lead_temperature"] == "Warm", "lead_temperature not updated"
        
        print("✅ PUT /api/leads/{lead_id} with new fields - PASSED")
    
    def test_get_lead_returns_new_fields(self):
        """Test GET /api/leads/{lead_id} returns new fields including days_since_last_contact"""
        # Create lead first
        test_uuid = uuid.uuid4().hex[:8]
        
        create_payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "GetTest",
            "email": f"test_{test_uuid}@example.com",
            "status": "Active",
            "lead_type": "Investor",
            "price_range": "$1M+",
            "timeline": "ASAP",
            "motivation": "Looking for investment properties",
            "last_interaction": "Met at networking event",
            "lead_temperature": "Hot"
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/leads", json=create_payload)
        assert create_response.status_code == 200
        lead_id = create_response.json()["lead_id"]
        self.created_leads.append(lead_id)
        
        # Update with last_contacted to test computed field (backend sets last_contacted=None on create)
        days_ago = 5
        last_contacted_date = (datetime.now() - timedelta(days=days_ago)).strftime("%Y-%m-%d")
        update_response = self.session.put(f"{BASE_URL}/api/leads/{lead_id}", 
                                            json={"last_contacted": last_contacted_date})
        assert update_response.status_code == 200
        
        # GET the lead
        get_response = self.session.get(f"{BASE_URL}/api/leads/{lead_id}")
        assert get_response.status_code == 200, f"GET failed: {get_response.text}"
        
        data = get_response.json()
        
        # Verify new fields
        assert data["lead_type"] == "Investor"
        assert data["price_range"] == "$1M+"
        assert data["timeline"] == "ASAP"
        assert data["motivation"] == "Looking for investment properties"
        assert data["last_interaction"] == "Met at networking event"
        assert data["lead_temperature"] == "Hot"
        
        # Verify computed field days_since_last_contact
        assert "days_since_last_contact" in data, "days_since_last_contact should be present"
        assert data["days_since_last_contact"] is not None, "days_since_last_contact should not be None after update"
        assert days_ago - 1 <= data["days_since_last_contact"] <= days_ago + 1, \
            f"days_since_last_contact should be ~{days_ago}, got {data['days_since_last_contact']}"
        
        print("✅ GET /api/leads/{lead_id} returns new fields and computed days_since_last_contact - PASSED")
    
    def test_get_all_leads_returns_new_fields(self):
        """Test GET /api/leads returns new fields for all leads"""
        # Create a test lead
        test_uuid = uuid.uuid4().hex[:8]
        create_payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "ListTest",
            "email": f"test_{test_uuid}@example.com",
            "status": "New",
            "lead_type": "Buyer",
            "price_range": "$300k-$400k",
            "timeline": "6+ months",
            "motivation": "First time home buyer",
            "last_interaction": "Inquiry via website",
            "lead_temperature": "Cold"
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/leads", json=create_payload)
        assert create_response.status_code == 200
        lead_id = create_response.json()["lead_id"]
        self.created_leads.append(lead_id)
        
        # GET all leads
        get_response = self.session.get(f"{BASE_URL}/api/leads")
        assert get_response.status_code == 200, f"GET /api/leads failed: {get_response.text}"
        
        leads = get_response.json()
        assert isinstance(leads, list), "Response should be a list"
        
        # Find our test lead
        test_lead = next((l for l in leads if l["lead_id"] == lead_id), None)
        assert test_lead is not None, "Created lead not found in list"
        
        # Verify new fields
        assert test_lead["lead_type"] == "Buyer"
        assert test_lead["price_range"] == "$300k-$400k"
        assert test_lead["timeline"] == "6+ months"
        assert test_lead["motivation"] == "First time home buyer"
        assert test_lead["last_interaction"] == "Inquiry via website"
        assert test_lead["lead_temperature"] == "Cold"
        
        print("✅ GET /api/leads returns new fields for all leads - PASSED")
    
    def test_lead_type_values(self):
        """Test all valid lead_type values: Buyer, Seller, Investor"""
        for lead_type in ["Buyer", "Seller", "Investor"]:
            test_uuid = uuid.uuid4().hex[:8]
            payload = {
                "first_name": f"TEST_{test_uuid}",
                "last_name": f"Type{lead_type}",
                "status": "New",
                "lead_type": lead_type
            }
            
            response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
            assert response.status_code == 200, f"Create lead with lead_type={lead_type} failed"
            
            data = response.json()
            self.created_leads.append(data["lead_id"])
            assert data["lead_type"] == lead_type
        
        print("✅ All lead_type values (Buyer/Seller/Investor) accepted - PASSED")
    
    def test_timeline_values(self):
        """Test all valid timeline values"""
        timelines = ["ASAP", "1-3 months", "3-6 months", "6+ months", "Just browsing"]
        
        for timeline in timelines:
            test_uuid = uuid.uuid4().hex[:8]
            payload = {
                "first_name": f"TEST_{test_uuid}",
                "last_name": f"Timeline",
                "status": "New",
                "timeline": timeline
            }
            
            response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
            assert response.status_code == 200, f"Create lead with timeline={timeline} failed"
            
            data = response.json()
            self.created_leads.append(data["lead_id"])
            assert data["timeline"] == timeline
        
        print("✅ All timeline values accepted - PASSED")
    
    def test_lead_temperature_values(self):
        """Test all valid lead_temperature values: Hot, Warm, Cold"""
        for temp in ["Hot", "Warm", "Cold"]:
            test_uuid = uuid.uuid4().hex[:8]
            payload = {
                "first_name": f"TEST_{test_uuid}",
                "last_name": f"Temp{temp}",
                "status": "New",
                "lead_temperature": temp
            }
            
            response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
            assert response.status_code == 200, f"Create lead with lead_temperature={temp} failed"
            
            data = response.json()
            self.created_leads.append(data["lead_id"])
            assert data["lead_temperature"] == temp
        
        print("✅ All lead_temperature values (Hot/Warm/Cold) accepted - PASSED")


class TestDaysSinceLastContact:
    """Test the computed days_since_last_contact field"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup: Login and get auth cookies"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"}
        )
        assert login_response.status_code == 200
        
        self.created_leads = []
        yield
        
        for lead_id in self.created_leads:
            try:
                self.session.delete(f"{BASE_URL}/api/leads/{lead_id}")
            except:
                pass
    
    def test_days_since_last_contact_computed_correctly(self):
        """Test that days_since_last_contact is computed correctly"""
        test_uuid = uuid.uuid4().hex[:8]
        days_ago = 10
        last_contacted_date = (datetime.now() - timedelta(days=days_ago)).strftime("%Y-%m-%d")
        
        # Create lead first (backend sets last_contacted=None on create for new leads)
        payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "DaysTest",
            "status": "Active"
        }
        
        response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        lead_id = data["lead_id"]
        self.created_leads.append(lead_id)
        
        # Update with last_contacted
        update_response = self.session.put(f"{BASE_URL}/api/leads/{lead_id}", 
                                           json={"last_contacted": last_contacted_date})
        assert update_response.status_code == 200
        updated_data = update_response.json()
        
        # days_since_last_contact should be ~10 (might be 9-11 due to timezone)
        assert "days_since_last_contact" in updated_data
        assert updated_data["days_since_last_contact"] is not None
        assert days_ago - 1 <= updated_data["days_since_last_contact"] <= days_ago + 1, \
            f"Expected ~{days_ago} days, got {updated_data['days_since_last_contact']}"
        
        print("✅ days_since_last_contact computed correctly - PASSED")
    
    def test_days_since_last_contact_null_when_never_contacted(self):
        """Test that days_since_last_contact is null when last_contacted is not set"""
        test_uuid = uuid.uuid4().hex[:8]
        
        payload = {
            "first_name": f"TEST_{test_uuid}",
            "last_name": "NeverContacted",
            "status": "New"
        }
        
        response = self.session.post(f"{BASE_URL}/api/leads", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        self.created_leads.append(data["lead_id"])
        
        # days_since_last_contact should be null
        assert data.get("days_since_last_contact") is None, \
            "days_since_last_contact should be null when never contacted"
        
        print("✅ days_since_last_contact is null when never contacted - PASSED")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
