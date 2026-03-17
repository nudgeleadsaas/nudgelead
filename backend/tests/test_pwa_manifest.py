"""
PWA Manifest and Assets Testing

Tests all PWA-specific requirements:
- manifest.json structure and values
- Icon accessibility
- Service worker accessibility
- index.html PWA meta tags
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')

class TestManifestJson:
    """Tests for manifest.json content and accessibility"""
    
    def test_manifest_accessible(self):
        """manifest.json should be accessible at /manifest.json"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        # Verify it's valid JSON
        data = response.json()
        assert isinstance(data, dict), "manifest.json should return a valid JSON object"
    
    def test_manifest_name(self):
        """manifest.json name should be 'NudgeLead'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("name") == "NudgeLead", f"Expected name='NudgeLead', got '{data.get('name')}'"
    
    def test_manifest_short_name(self):
        """manifest.json short_name should be 'NudgeLead'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("short_name") == "NudgeLead", f"Expected short_name='NudgeLead', got '{data.get('short_name')}'"
    
    def test_manifest_start_url(self):
        """manifest.json start_url should be '/app/dashboard'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("start_url") == "/app/dashboard", f"Expected start_url='/app/dashboard', got '{data.get('start_url')}'"
    
    def test_manifest_scope(self):
        """manifest.json scope should be '/app/'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("scope") == "/app/", f"Expected scope='/app/', got '{data.get('scope')}'"
    
    def test_manifest_display(self):
        """manifest.json display should be 'standalone'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("display") == "standalone", f"Expected display='standalone', got '{data.get('display')}'"
    
    def test_manifest_theme_color(self):
        """manifest.json theme_color should be '#1f7a63'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("theme_color") == "#1f7a63", f"Expected theme_color='#1f7a63', got '{data.get('theme_color')}'"
    
    def test_manifest_background_color(self):
        """manifest.json background_color should be '#ffffff'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        assert data.get("background_color") == "#ffffff", f"Expected background_color='#ffffff', got '{data.get('background_color')}'"
    
    def test_manifest_has_four_icons(self):
        """manifest.json should have 4 icon entries (192x192 any, 512x512 any, 192x192 maskable, 512x512 maskable)"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        icons = data.get("icons", [])
        assert len(icons) == 4, f"Expected 4 icons, got {len(icons)}"
    
    def test_manifest_has_192_any_icon(self):
        """manifest.json should have 192x192 icon with purpose 'any'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        icons = data.get("icons", [])
        found = any(
            i.get("sizes") == "192x192" and i.get("purpose") == "any" 
            for i in icons
        )
        assert found, "Missing 192x192 icon with purpose 'any'"
    
    def test_manifest_has_512_any_icon(self):
        """manifest.json should have 512x512 icon with purpose 'any'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        icons = data.get("icons", [])
        found = any(
            i.get("sizes") == "512x512" and i.get("purpose") == "any" 
            for i in icons
        )
        assert found, "Missing 512x512 icon with purpose 'any'"
    
    def test_manifest_has_192_maskable_icon(self):
        """manifest.json should have 192x192 icon with purpose 'maskable'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        icons = data.get("icons", [])
        found = any(
            i.get("sizes") == "192x192" and i.get("purpose") == "maskable" 
            for i in icons
        )
        assert found, "Missing 192x192 icon with purpose 'maskable'"
    
    def test_manifest_has_512_maskable_icon(self):
        """manifest.json should have 512x512 icon with purpose 'maskable'"""
        response = requests.get(f"{BASE_URL}/manifest.json", timeout=10)
        data = response.json()
        icons = data.get("icons", [])
        found = any(
            i.get("sizes") == "512x512" and i.get("purpose") == "maskable" 
            for i in icons
        )
        assert found, "Missing 512x512 icon with purpose 'maskable'"


class TestPWAIcons:
    """Tests for PWA icon accessibility"""
    
    def test_icon_192_accessible(self):
        """icon-192x192.png should be accessible and return 200"""
        response = requests.get(f"{BASE_URL}/icon-192x192.png", timeout=10)
        assert response.status_code == 200, f"icon-192x192.png returned {response.status_code}"
        # Verify it's a PNG image
        assert "image/png" in response.headers.get("content-type", ""), "icon-192x192.png should have image/png content-type"
    
    def test_icon_512_accessible(self):
        """icon-512x512.png should be accessible and return 200"""
        response = requests.get(f"{BASE_URL}/icon-512x512.png", timeout=10)
        assert response.status_code == 200, f"icon-512x512.png returned {response.status_code}"
        # Verify it's a PNG image
        assert "image/png" in response.headers.get("content-type", ""), "icon-512x512.png should have image/png content-type"


class TestServiceWorker:
    """Tests for service worker accessibility"""
    
    def test_sw_accessible(self):
        """sw.js should be accessible and return 200"""
        response = requests.get(f"{BASE_URL}/sw.js", timeout=10)
        assert response.status_code == 200, f"sw.js returned {response.status_code}"
    
    def test_sw_is_javascript(self):
        """sw.js should have JavaScript content type"""
        response = requests.get(f"{BASE_URL}/sw.js", timeout=10)
        content_type = response.headers.get("content-type", "")
        # Could be application/javascript or text/javascript
        assert "javascript" in content_type.lower() or "text/plain" in content_type.lower(), \
            f"sw.js should be JavaScript, got {content_type}"
    
    def test_sw_contains_app_scope(self):
        """sw.js should handle /app/ routes"""
        response = requests.get(f"{BASE_URL}/sw.js", timeout=10)
        content = response.text
        assert "/app/" in content, "sw.js should reference /app/ scope"


class TestIndexHtmlPWATags:
    """Tests for index.html PWA-related meta tags and links"""
    
    def test_index_has_manifest_link(self):
        """index.html should contain <link rel='manifest' href='/manifest.json'>"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        assert response.status_code == 200
        content = response.text
        # Check for manifest link - could be single or double quotes
        assert ('rel="manifest"' in content or "rel='manifest'" in content) and \
               ('href="/manifest.json"' in content or "href='/manifest.json'" in content), \
            "Missing manifest link in index.html"
    
    def test_index_has_theme_color_meta(self):
        """index.html should contain <meta name='theme-color' content='#1f7a63'>"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        content = response.text
        # Check for theme-color meta tag
        assert 'name="theme-color"' in content or "name='theme-color'" in content, \
            "Missing theme-color meta tag in index.html"
        assert 'content="#1f7a63"' in content or "content='#1f7a63'" in content, \
            "theme-color should be #1f7a63"
    
    def test_index_has_apple_touch_icon(self):
        """index.html should contain apple-touch-icon link"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        content = response.text
        assert 'rel="apple-touch-icon"' in content or "rel='apple-touch-icon'" in content, \
            "Missing apple-touch-icon link in index.html"
    
    def test_index_has_apple_mobile_web_app_capable(self):
        """index.html should contain apple-mobile-web-app-capable meta"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        content = response.text
        assert 'name="apple-mobile-web-app-capable"' in content or "name='apple-mobile-web-app-capable'" in content, \
            "Missing apple-mobile-web-app-capable meta tag in index.html"


class TestMarketingAndAppRoutes:
    """Test that marketing and app routes load with manifest link"""
    
    def test_landing_page_loads(self):
        """Marketing landing page (/) should load correctly"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        assert response.status_code == 200, f"Landing page returned {response.status_code}"
    
    def test_landing_has_manifest_link(self):
        """Landing page should have manifest link"""
        response = requests.get(f"{BASE_URL}/", timeout=10)
        content = response.text
        assert 'href="/manifest.json"' in content or "href='/manifest.json'" in content, \
            "Landing page missing manifest link"


class TestLoginFlow:
    """Test that login flow still works"""
    
    def test_login_returns_200(self):
        """Login with valid credentials should return 200"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            timeout=10
        )
        assert response.status_code == 200, f"Login returned {response.status_code}"
    
    def test_login_sets_auth_cookie(self):
        """Login should set auth cookie"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testai2@test.com", "password": "test123"},
            timeout=10
        )
        assert "set-cookie" in [h.lower() for h in response.headers.keys()], \
            "Login should set auth cookie"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
