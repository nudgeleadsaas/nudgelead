"""
Analytics Dashboard API Tests
Tests for /api/analytics/summary and /api/analytics/send-report endpoints
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAnalyticsAPI:
    """Analytics Dashboard API endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session with admin authentication"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Login as admin user
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"}
        )
        assert login_response.status_code == 200, f"Admin login failed: {login_response.text}"
        
        user_data = login_response.json()
        assert user_data.get("role") == "admin", "Test user must be admin"
        
        self.user_id = user_data.get("user_id")
        yield
    
    # ========== /api/analytics/summary Tests ==========
    
    def test_analytics_summary_default_days(self):
        """Test analytics summary with default 1 day period"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        # Verify required fields exist
        required_fields = [
            "period_days", "total_page_views", "unique_visitors",
            "start_trial_clicks", "signups", "conversion_rate",
            "events_by_type", "traffic_sources", "devices",
            "browsers", "locations", "daily_breakdown"
        ]
        for field in required_fields:
            assert field in data, f"Missing required field: {field}"
        
        # Verify default period is 1 day
        assert data["period_days"] == 1
        
        # Verify data types
        assert isinstance(data["unique_visitors"], int)
        assert isinstance(data["total_page_views"], int)
        assert isinstance(data["signups"], int)
        assert isinstance(data["conversion_rate"], (int, float))
        assert isinstance(data["traffic_sources"], dict)
        assert isinstance(data["devices"], dict)
        assert isinstance(data["browsers"], dict)
        assert isinstance(data["locations"], list)
        assert isinstance(data["daily_breakdown"], dict)
        print(f"✓ Analytics summary returned with {data['unique_visitors']} unique visitors, {data['signups']} signups")
    
    def test_analytics_summary_7_days(self):
        """Test analytics summary with 7 day period"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=7")
        
        assert response.status_code == 200
        data = response.json()
        assert data["period_days"] == 7
        print(f"✓ 7-day summary: {data['unique_visitors']} visitors, {data['total_page_views']} page views")
    
    def test_analytics_summary_14_days(self):
        """Test analytics summary with 14 day period"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=14")
        
        assert response.status_code == 200
        data = response.json()
        assert data["period_days"] == 14
        print(f"✓ 14-day summary: {data['unique_visitors']} visitors")
    
    def test_analytics_summary_30_days(self):
        """Test analytics summary with 30 day period"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=30")
        
        assert response.status_code == 200
        data = response.json()
        assert data["period_days"] == 30
        print(f"✓ 30-day summary: {data['unique_visitors']} visitors")
    
    def test_analytics_traffic_sources_structure(self):
        """Verify traffic sources contain expected keys"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=7")
        
        assert response.status_code == 200
        data = response.json()
        
        traffic_sources = data["traffic_sources"]
        expected_sources = ["Direct", "Organic", "Social", "Referral"]
        for source in expected_sources:
            assert source in traffic_sources, f"Missing traffic source: {source}"
            assert isinstance(traffic_sources[source], int)
        print(f"✓ Traffic sources: Direct={traffic_sources['Direct']}, Organic={traffic_sources['Organic']}, Social={traffic_sources['Social']}, Referral={traffic_sources['Referral']}")
    
    def test_analytics_conversion_rate_calculation(self):
        """Verify conversion rate is calculated correctly"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=7")
        
        assert response.status_code == 200
        data = response.json()
        
        unique_visitors = data["unique_visitors"]
        signups = data["signups"]
        conversion_rate = data["conversion_rate"]
        
        if unique_visitors > 0:
            expected_rate = round((signups / unique_visitors * 100), 2)
            assert conversion_rate == expected_rate, f"Expected conversion rate {expected_rate}, got {conversion_rate}"
        else:
            assert conversion_rate == 0
        print(f"✓ Conversion rate: {conversion_rate}% ({signups} signups / {unique_visitors} visitors)")
    
    def test_analytics_locations_structure(self):
        """Verify locations array structure"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=7")
        
        assert response.status_code == 200
        data = response.json()
        
        locations = data["locations"]
        assert isinstance(locations, list)
        
        for loc in locations:
            assert "location" in loc, "Location item missing 'location' field"
            assert "count" in loc, "Location item missing 'count' field"
            assert isinstance(loc["count"], int)
        print(f"✓ Locations: {len(locations)} unique locations")
    
    def test_analytics_daily_breakdown_structure(self):
        """Verify daily breakdown structure"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary?days=7")
        
        assert response.status_code == 200
        data = response.json()
        
        daily = data["daily_breakdown"]
        assert isinstance(daily, dict)
        
        for date, events in daily.items():
            # Date should be in YYYY-MM-DD format
            assert len(date) == 10 and date[4] == '-' and date[7] == '-', f"Invalid date format: {date}"
            assert isinstance(events, dict)
        print(f"✓ Daily breakdown: {len(daily)} days of data")
    
    # ========== /api/analytics/send-report Tests ==========
    
    def test_send_analytics_report(self):
        """Test sending analytics report email"""
        response = self.session.post(f"{BASE_URL}/api/analytics/send-report")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "message" in data
        assert "testai2@test.com" in data["message"], "Should confirm email was sent to admin"
        print(f"✓ Analytics report sent: {data['message']}")
    
    # ========== Authorization Tests ==========
    
    def test_analytics_summary_unauthenticated(self):
        """Test analytics summary requires authentication"""
        # Create new session without auth
        new_session = requests.Session()
        response = new_session.get(f"{BASE_URL}/api/analytics/summary")
        
        assert response.status_code == 401, f"Expected 401 for unauthenticated, got {response.status_code}"
        print("✓ Unauthenticated request correctly returns 401")
    
    def test_send_report_unauthenticated(self):
        """Test send report requires authentication"""
        new_session = requests.Session()
        response = new_session.post(f"{BASE_URL}/api/analytics/send-report")
        
        assert response.status_code == 401, f"Expected 401 for unauthenticated, got {response.status_code}"
        print("✓ Send report correctly requires authentication")


class TestAnalyticsNonAdminAccess:
    """Test that non-admin users cannot access analytics"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Create a non-admin test user"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Try to register a new non-admin user
        import uuid
        test_email = f"test_nonadmin_{uuid.uuid4().hex[:8]}@test.com"
        register_response = self.session.post(
            f"{BASE_URL}/api/auth/register",
            json={
                "email": test_email,
                "password": "test123",
                "name": "Non Admin Test User"
            }
        )
        
        if register_response.status_code == 200:
            user_data = register_response.json()
            self.user_id = user_data.get("user_id")
            self.test_email = test_email
            print(f"Created non-admin user: {test_email}")
        elif register_response.status_code == 400:
            # User might already exist, try login
            login_response = self.session.post(
                f"{BASE_URL}/api/auth/login",
                json={"email": test_email, "password": "test123"}
            )
            if login_response.status_code == 200:
                user_data = login_response.json()
                self.user_id = user_data.get("user_id")
                self.test_email = test_email
        
        yield
    
    def test_analytics_summary_non_admin_forbidden(self):
        """Non-admin users should get 403 when accessing analytics summary"""
        response = self.session.get(f"{BASE_URL}/api/analytics/summary")
        
        assert response.status_code == 403, f"Expected 403 for non-admin, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "admin" in data.get("detail", "").lower() or "403" in str(response.status_code)
        print("✓ Non-admin correctly gets 403 Forbidden for analytics summary")
    
    def test_send_report_non_admin_forbidden(self):
        """Non-admin users should get 403 when trying to send report"""
        response = self.session.post(f"{BASE_URL}/api/analytics/send-report")
        
        assert response.status_code == 403, f"Expected 403 for non-admin, got {response.status_code}: {response.text}"
        print("✓ Non-admin correctly gets 403 Forbidden for send report")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
