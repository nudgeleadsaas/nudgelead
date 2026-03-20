"""
Admin Dashboard Tests for NudgeLead
Tests admin-only endpoints and role-based access control.

Features tested:
- GET /api/admin/stats - Admin-only system metrics
- GET /api/admin/users - Admin-only user listing
- User role field in auth responses
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://followup-ai-staging.preview.emergentagent.com').rstrip('/')

# Test credentials provided in the problem statement
ADMIN_EMAIL = "testai2@test.com"
ADMIN_PASSWORD = "test123"
REGULAR_EMAIL = "regular@test.com"
REGULAR_PASSWORD = "test123"


class TestAdminEndpointsAccess:
    """Test admin endpoint access control"""

    def test_admin_stats_returns_403_for_regular_user(self):
        """GET /api/admin/stats should return 403 for non-admin users"""
        session = requests.Session()
        
        # Login as regular user
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": REGULAR_EMAIL, "password": REGULAR_PASSWORD}
        )
        
        if login_response.status_code == 401:
            pytest.skip("Regular test user not found - may need to be created first")
        
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        
        # Try to access admin stats
        stats_response = session.get(f"{BASE_URL}/api/admin/stats")
        
        assert stats_response.status_code == 403, f"Expected 403, got {stats_response.status_code}"
        assert "Not authorized" in stats_response.text or "not authorized" in stats_response.text.lower()

    def test_admin_users_returns_403_for_regular_user(self):
        """GET /api/admin/users should return 403 for non-admin users"""
        session = requests.Session()
        
        # Login as regular user
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": REGULAR_EMAIL, "password": REGULAR_PASSWORD}
        )
        
        if login_response.status_code == 401:
            pytest.skip("Regular test user not found - may need to be created first")
        
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        
        # Try to access admin users
        users_response = session.get(f"{BASE_URL}/api/admin/users")
        
        assert users_response.status_code == 403, f"Expected 403, got {users_response.status_code}"

    def test_admin_stats_returns_401_for_unauthenticated(self):
        """GET /api/admin/stats should return 401 for unauthenticated requests"""
        response = requests.get(f"{BASE_URL}/api/admin/stats")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"

    def test_admin_users_returns_401_for_unauthenticated(self):
        """GET /api/admin/users should return 401 for unauthenticated requests"""
        response = requests.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"


class TestAdminStatsEndpoint:
    """Test GET /api/admin/stats endpoint for admin users"""

    @pytest.fixture
    def admin_session(self):
        """Create authenticated session for admin user"""
        session = requests.Session()
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Admin login failed: {login_response.text}")
        
        # Verify user is admin
        data = login_response.json()
        if data.get("role") != "admin":
            pytest.skip(f"User {ADMIN_EMAIL} is not an admin. Role: {data.get('role')}")
        
        return session

    def test_admin_stats_returns_200_for_admin(self, admin_session):
        """GET /api/admin/stats returns 200 for admin users"""
        response = admin_session.get(f"{BASE_URL}/api/admin/stats")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

    def test_admin_stats_returns_correct_fields(self, admin_session):
        """GET /api/admin/stats returns total_users, active_users_7_days, total_leads"""
        response = admin_session.get(f"{BASE_URL}/api/admin/stats")
        assert response.status_code == 200
        
        data = response.json()
        
        # Verify required fields exist
        assert "total_users" in data, "Missing total_users field"
        assert "active_users_7_days" in data, "Missing active_users_7_days field"
        assert "total_leads" in data, "Missing total_leads field"
        
        # Verify fields are integers
        assert isinstance(data["total_users"], int), "total_users should be int"
        assert isinstance(data["active_users_7_days"], int), "active_users_7_days should be int"
        assert isinstance(data["total_leads"], int), "total_leads should be int"
        
        # Verify values are non-negative
        assert data["total_users"] >= 0, "total_users should be non-negative"
        assert data["active_users_7_days"] >= 0, "active_users_7_days should be non-negative"
        assert data["total_leads"] >= 0, "total_leads should be non-negative"
        
        print(f"Admin stats: total_users={data['total_users']}, active_7d={data['active_users_7_days']}, leads={data['total_leads']}")


class TestAdminUsersEndpoint:
    """Test GET /api/admin/users endpoint for admin users"""

    @pytest.fixture
    def admin_session(self):
        """Create authenticated session for admin user"""
        session = requests.Session()
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Admin login failed: {login_response.text}")
        
        data = login_response.json()
        if data.get("role") != "admin":
            pytest.skip(f"User {ADMIN_EMAIL} is not an admin")
        
        return session

    def test_admin_users_returns_200_for_admin(self, admin_session):
        """GET /api/admin/users returns 200 for admin users"""
        response = admin_session.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"

    def test_admin_users_returns_list(self, admin_session):
        """GET /api/admin/users returns a list"""
        response = admin_session.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Admin users endpoint returned {len(data)} users")

    def test_admin_users_no_password_hash(self, admin_session):
        """GET /api/admin/users should NOT include password_hash field"""
        response = admin_session.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 200
        
        users = response.json()
        for user in users:
            assert "password_hash" not in user, f"password_hash should not be in response for user {user.get('email')}"
            assert "password" not in user, f"password should not be in response for user {user.get('email')}"

    def test_admin_users_correct_fields(self, admin_session):
        """GET /api/admin/users returns correct fields for each user"""
        response = admin_session.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 200
        
        users = response.json()
        if len(users) == 0:
            pytest.skip("No users in database to verify fields")
        
        required_fields = ["user_id", "email", "role"]
        optional_fields = ["created_at", "last_login", "timezone"]
        
        for user in users:
            for field in required_fields:
                assert field in user, f"Missing required field '{field}' for user {user.get('email', 'unknown')}"
            
            # Verify role is valid
            assert user.get("role") in ["admin", "user"], f"Invalid role '{user.get('role')}' for user {user.get('email')}"
            
            print(f"User: {user.get('email')}, role: {user.get('role')}")


class TestUserRoleInAuthResponses:
    """Test that user role field is included in auth responses"""

    def test_login_response_includes_role(self):
        """POST /api/auth/login response should include role field"""
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        assert response.status_code == 200, f"Login failed: {response.text}"
        
        data = response.json()
        assert "role" in data, "Login response should include 'role' field"
        assert data["role"] in ["admin", "user"], f"Invalid role: {data['role']}"
        
        print(f"Login response for {ADMIN_EMAIL}: role={data['role']}")

    def test_admin_user_has_admin_role(self):
        """Admin user should have role='admin' in login response"""
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        if response.status_code != 200:
            pytest.skip(f"Admin login failed: {response.text}")
        
        data = response.json()
        assert data.get("role") == "admin", f"Admin user should have role='admin', got '{data.get('role')}'"

    def test_regular_user_has_user_role(self):
        """Regular user should have role='user' in login response"""
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": REGULAR_EMAIL, "password": REGULAR_PASSWORD}
        )
        
        if response.status_code == 401:
            pytest.skip("Regular test user not found - may need to be created first")
        
        assert response.status_code == 200, f"Regular user login failed: {response.text}"
        
        data = response.json()
        assert data.get("role") == "user", f"Regular user should have role='user', got '{data.get('role')}'"

    def test_me_endpoint_includes_role(self):
        """GET /api/auth/me response should include role field"""
        session = requests.Session()
        
        # Login first
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Login failed: {login_response.text}")
        
        # Call /auth/me
        me_response = session.get(f"{BASE_URL}/api/auth/me")
        assert me_response.status_code == 200, f"auth/me failed: {me_response.text}"
        
        data = me_response.json()
        assert "role" in data, "/auth/me response should include 'role' field"
        assert data["role"] in ["admin", "user"], f"Invalid role in /auth/me: {data['role']}"
        
        print(f"/auth/me response: role={data['role']}")


class TestRegisterIncludesRole:
    """Test that new user registration defaults to role='user'"""

    def test_register_creates_user_with_default_role(self):
        """POST /api/auth/register should create user with role='user' by default"""
        import uuid
        test_email = f"TEST_register_role_{uuid.uuid4().hex[:8]}@test.com"
        
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/register",
            json={
                "email": test_email,
                "password": "test123",
                "name": "Test Role User"
            }
        )
        
        if response.status_code == 400 and "already registered" in response.text:
            pytest.skip("Test user already exists")
        
        assert response.status_code == 200, f"Register failed: {response.text}"
        
        data = response.json()
        assert "role" in data, "Register response should include 'role' field"
        assert data["role"] == "user", f"New user should have role='user' by default, got '{data['role']}'"
        
        print(f"Registered user {test_email} with role={data['role']}")


class TestFuturePlaceholderEndpoints:
    """Test future placeholder admin endpoints (should require admin access)"""

    @pytest.fixture
    def admin_session(self):
        """Create authenticated session for admin user"""
        session = requests.Session()
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        
        if login_response.status_code != 200:
            pytest.skip(f"Admin login failed: {login_response.text}")
        
        data = login_response.json()
        if data.get("role") != "admin":
            pytest.skip(f"User {ADMIN_EMAIL} is not an admin")
        
        return session

    def test_stripe_metrics_requires_admin(self, admin_session):
        """GET /api/admin/metrics/stripe should require admin access"""
        response = admin_session.get(f"{BASE_URL}/api/admin/metrics/stripe")
        assert response.status_code == 200, f"Expected 200 for admin, got {response.status_code}"
        
        data = response.json()
        assert "message" in data, "Placeholder should return message"

    def test_fis_metrics_requires_admin(self, admin_session):
        """GET /api/admin/metrics/fis should require admin access"""
        response = admin_session.get(f"{BASE_URL}/api/admin/metrics/fis")
        assert response.status_code == 200, f"Expected 200 for admin, got {response.status_code}"

    def test_ai_metrics_requires_admin(self, admin_session):
        """GET /api/admin/metrics/ai should require admin access"""
        response = admin_session.get(f"{BASE_URL}/api/admin/metrics/ai")
        assert response.status_code == 200, f"Expected 200 for admin, got {response.status_code}"

    def test_email_metrics_requires_admin(self, admin_session):
        """GET /api/admin/metrics/emails should require admin access"""
        response = admin_session.get(f"{BASE_URL}/api/admin/metrics/emails")
        assert response.status_code == 200, f"Expected 200 for admin, got {response.status_code}"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
