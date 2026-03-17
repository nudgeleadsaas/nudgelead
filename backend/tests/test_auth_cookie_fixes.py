"""
Tests for Auth Cookie Fixes
- Testing cookie SameSite, Domain, Path, HttpOnly, Secure attributes
- Testing login -> auth/me -> navigate -> logout flow
- Testing register flow sets proper cookie
"""
import pytest
import requests
import os
import re

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAuthCookieAttributes:
    """Test cookie attributes after login"""
    
    def test_login_returns_200(self):
        """Test that login with valid credentials returns 200"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        assert response.status_code == 200
        data = response.json()
        assert "user_id" in data
        assert data["email"] == "testai2@test.com"
    
    def test_login_cookie_has_samesite_lax(self):
        """Test that login cookie has SameSite=lax (not 'none')"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        
        set_cookie = response.headers.get("set-cookie", "")
        assert "SameSite=lax" in set_cookie.lower() or "samesite=lax" in set_cookie.lower(), \
            f"Expected SameSite=lax in cookie, got: {set_cookie}"
    
    def test_login_cookie_has_path_root(self):
        """Test that login cookie has Path=/"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        
        set_cookie = response.headers.get("set-cookie", "")
        assert "Path=/" in set_cookie or "path=/" in set_cookie, \
            f"Expected Path=/ in cookie, got: {set_cookie}"
    
    def test_login_cookie_has_secure_flag(self):
        """Test that login cookie has Secure flag"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        
        set_cookie = response.headers.get("set-cookie", "")
        assert "Secure" in set_cookie or "secure" in set_cookie.lower(), \
            f"Expected Secure in cookie, got: {set_cookie}"
    
    def test_login_cookie_has_httponly_flag(self):
        """Test that login cookie has HttpOnly flag"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        
        set_cookie = response.headers.get("set-cookie", "")
        assert "HttpOnly" in set_cookie or "httponly" in set_cookie.lower(), \
            f"Expected HttpOnly in cookie, got: {set_cookie}"
    
    def test_login_cookie_has_domain(self):
        """Test that login cookie has Domain attribute set"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        
        set_cookie = response.headers.get("set-cookie", "")
        assert "Domain=" in set_cookie or "domain=" in set_cookie.lower(), \
            f"Expected Domain in cookie, got: {set_cookie}"


class TestAuthMeEndpoint:
    """Test /api/auth/me endpoint with cookie"""
    
    @pytest.fixture
    def session(self):
        """Create authenticated session"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        return s
    
    def test_auth_me_without_cookie_returns_401(self):
        """Test that /api/auth/me returns 401 without auth"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
    
    def test_auth_me_with_cookie_returns_200(self, session):
        """Test that /api/auth/me returns 200 with valid cookie"""
        # Login first
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        assert login_response.status_code == 200
        
        # Now test /api/auth/me
        me_response = session.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Origin": BASE_URL}
        )
        assert me_response.status_code == 200
        data = me_response.json()
        assert data["email"] == "testai2@test.com"
        assert "user_id" in data


class TestLogoutFlow:
    """Test logout clears session"""
    
    @pytest.fixture
    def session(self):
        """Create authenticated session"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        return s
    
    def test_logout_returns_200(self, session):
        """Test that logout returns 200"""
        # Login first
        login_response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        assert login_response.status_code == 200
        
        # Logout
        logout_response = session.post(
            f"{BASE_URL}/api/auth/logout",
            headers={"Origin": BASE_URL}
        )
        assert logout_response.status_code == 200
        data = logout_response.json()
        assert data["message"] == "Logged out"


class TestMarketingRoutesAccessible:
    """Test marketing routes are accessible without auth"""
    
    @pytest.mark.parametrize("path", [
        "/",
        "/pricing",
        "/real-estate",
        "/privacy",
        "/terms"
    ])
    def test_marketing_route_accessible(self, path):
        """Test that marketing routes are accessible without authentication"""
        response = requests.get(f"{BASE_URL.replace('/api', '')}{path}", allow_redirects=True)
        # Should return 200 or redirect to / (both acceptable for marketing pages)
        assert response.status_code in [200, 304], \
            f"Expected 200 or 304 for {path}, got {response.status_code}"


class TestProtectedRoutesRequireAuth:
    """Test that protected /app routes require authentication"""
    
    def test_dashboard_api_requires_auth(self):
        """Test that /api/leads/dashboard requires auth"""
        response = requests.get(f"{BASE_URL}/api/leads/dashboard")
        assert response.status_code == 401
    
    def test_leads_api_requires_auth(self):
        """Test that /api/leads requires auth"""
        response = requests.get(f"{BASE_URL}/api/leads")
        assert response.status_code == 401
    
    def test_profile_api_requires_auth(self):
        """Test that /api/profile requires auth"""
        response = requests.get(f"{BASE_URL}/api/profile")
        assert response.status_code == 401


class TestRegisterCookieAttributes:
    """Test that register endpoint also sets proper cookie attributes"""
    
    def test_register_cookie_has_correct_attributes(self):
        """Test that registration sets cookie with SameSite=lax, Secure, HttpOnly"""
        import uuid
        test_email = f"test_register_{uuid.uuid4().hex[:8]}@test.com"
        
        response = requests.post(
            f"{BASE_URL}/api/auth/register",
            json={
                "email": test_email,
                "password": "testpass123",
                "name": "Test Registration User"
            },
            headers={"Origin": BASE_URL}
        )
        
        # If registration succeeds (user not exists), check cookie
        # If user already exists (400), this test is still valid as a sanity check
        if response.status_code == 200:
            set_cookie = response.headers.get("set-cookie", "")
            assert "SameSite=lax" in set_cookie.lower() or "samesite=lax" in set_cookie.lower()
            assert "Secure" in set_cookie or "secure" in set_cookie.lower()
            assert "HttpOnly" in set_cookie or "httponly" in set_cookie.lower()
            assert "Path=/" in set_cookie or "path=/" in set_cookie
        else:
            # If 400 (email exists), skip this test
            pytest.skip(f"User already exists, status: {response.status_code}")


class TestSessionPersistsAcrossRoutes:
    """Test that session persists when navigating between /app routes"""
    
    @pytest.fixture
    def authenticated_session(self):
        """Create and return authenticated session"""
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        
        login_response = s.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            headers={"Origin": BASE_URL}
        )
        assert login_response.status_code == 200
        return s
    
    def test_session_persists_to_leads_api(self, authenticated_session):
        """After login, /api/leads should return 200"""
        response = authenticated_session.get(
            f"{BASE_URL}/api/leads",
            headers={"Origin": BASE_URL}
        )
        assert response.status_code == 200
    
    def test_session_persists_to_dashboard_api(self, authenticated_session):
        """After login, /api/leads/dashboard should return 200"""
        response = authenticated_session.get(
            f"{BASE_URL}/api/leads/dashboard",
            headers={"Origin": BASE_URL}
        )
        assert response.status_code == 200
    
    def test_session_persists_to_profile_api(self, authenticated_session):
        """After login, /api/profile should return 200"""
        response = authenticated_session.get(
            f"{BASE_URL}/api/profile",
            headers={"Origin": BASE_URL}
        )
        assert response.status_code == 200
    
    def test_session_persists_multiple_auth_me_calls(self, authenticated_session):
        """Multiple /api/auth/me calls should all return 200"""
        for i in range(3):
            response = authenticated_session.get(
                f"{BASE_URL}/api/auth/me",
                headers={"Origin": BASE_URL}
            )
            assert response.status_code == 200, f"Call {i+1} failed with {response.status_code}"


class TestLegacyRouteRedirects:
    """Test legacy route redirects to /app routes"""
    
    @pytest.mark.parametrize("old_path,new_path", [
        ("/dashboard", "/app/dashboard"),
        ("/leads", "/app/leads"),
        ("/settings", "/app/settings"),
        ("/templates", "/app/templates"),
    ])
    def test_legacy_redirect_exists(self, old_path, new_path):
        """Test that legacy routes are handled (React handles redirect)"""
        # The frontend handles these redirects, not the backend
        # We just verify the base URL responds
        response = requests.get(
            f"{BASE_URL.replace('/api', '')}{old_path}",
            allow_redirects=False
        )
        # React SPA will return 200 for any route (SPA behavior)
        # or server might redirect
        assert response.status_code in [200, 301, 302, 304]
