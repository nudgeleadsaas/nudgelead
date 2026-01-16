import requests
import sys
import json
from datetime import datetime, timedelta

class NudgeLeadAPITester:
    def __init__(self, base_url="https://nudgelead.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.session = requests.Session()  # Use session to handle cookies
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_lead_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_endpoints(self):
        """Test basic health endpoints"""
        print("\n=== HEALTH CHECK TESTS ===")
        
        self.run_test("Root endpoint", "GET", "", 200)
        self.run_test("Health endpoint", "GET", "health", 200)

    def test_auth_registration(self):
        """Test user registration"""
        print("\n=== AUTHENTICATION TESTS ===")
        
        # Test registration
        timestamp = datetime.now().strftime("%H%M%S")
        test_user_data = {
            "email": f"test.user.{timestamp}@example.com",
            "password": "TestPass123!",
            "name": f"Test User {timestamp}"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=test_user_data
        )
        
        if success and response.get('user_id'):
            self.user_id = response['user_id']
            print(f"   Created user: {self.user_id}")
            return True
        return False

    def test_auth_login(self):
        """Test user login"""
        if not self.user_id:
            print("❌ Cannot test login - no user created")
            return False
            
        # Test login with same credentials
        timestamp = datetime.now().strftime("%H%M%S")
        login_data = {
            "email": f"test.user.{timestamp}@example.com",
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and response.get('user_id'):
            print(f"   Logged in user: {response['user_id']}")
            return True
        return False

    def test_auth_me(self):
        """Test /auth/me endpoint"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        
        if success and response.get('user_id'):
            self.user_id = response['user_id']
            print(f"   Current user: {self.user_id}")
            return True
        return False

    def test_leads_crud(self):
        """Test lead CRUD operations"""
        print("\n=== LEAD MANAGEMENT TESTS ===")
        
        if not self.user_id:
            print("❌ Cannot test leads - not authenticated")
            return False

        # Test create lead
        lead_data = {
            "first_name": "Test",
            "last_name": "Lead",
            "email": "test.lead@example.com",
            "phone": "(555) 123-4567",
            "notes": "Test lead for API testing",
            "status": "New",
            "follow_up_date": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d"),
            "tags": ["Hot", "Long-term"]
        }
        
        success, response = self.run_test(
            "Create Lead",
            "POST",
            "leads",
            200,
            data=lead_data
        )
        
        if success and response.get('lead_id'):
            self.test_lead_id = response['lead_id']
            print(f"   Created lead: {self.test_lead_id}")
        else:
            return False

        # Test get all leads
        success, response = self.run_test(
            "Get All Leads",
            "GET",
            "leads",
            200
        )
        
        if not success:
            return False

        # Test get dashboard leads
        success, response = self.run_test(
            "Get Dashboard Leads",
            "GET",
            "leads/dashboard",
            200
        )
        
        if not success:
            return False

        # Test get specific lead
        if self.test_lead_id:
            success, response = self.run_test(
                "Get Specific Lead",
                "GET",
                f"leads/{self.test_lead_id}",
                200
            )
            
            if not success:
                return False

            # Test update lead
            update_data = {
                "status": "Nurturing",
                "notes": "Updated notes for testing"
            }
            
            success, response = self.run_test(
                "Update Lead",
                "PUT",
                f"leads/{self.test_lead_id}",
                200,
                data=update_data
            )
            
            if not success:
                return False

        return True

    def test_ai_suggestions(self):
        """Test AI follow-up suggestions"""
        print("\n=== AI SUGGESTION TESTS ===")
        
        if not self.test_lead_id:
            print("❌ Cannot test AI - no test lead available")
            return False

        # Test AI suggestion generation
        ai_request = {
            "lead_id": self.test_lead_id,
            "tone": "email"
        }
        
        success, response = self.run_test(
            "Generate AI Follow-up (Email)",
            "POST",
            "ai/suggest",
            200,
            data=ai_request
        )
        
        if success and response.get('message'):
            print(f"   AI Reason: {response.get('reason', 'N/A')[:50]}...")
            print(f"   AI Message: {response.get('message', 'N/A')[:50]}...")
        else:
            return False

        # Test SMS tone
        ai_request["tone"] = "sms"
        success, response = self.run_test(
            "Generate AI Follow-up (SMS)",
            "POST",
            "ai/suggest",
            200,
            data=ai_request
        )
        
        if not success:
            return False

        # Test AI history
        success, response = self.run_test(
            "Get AI Suggestion History",
            "GET",
            f"ai/history/{self.test_lead_id}",
            200
        )
        
        return success

    def test_cleanup(self):
        """Clean up test data"""
        print("\n=== CLEANUP ===")
        
        if self.test_lead_id:
            success, _ = self.run_test(
                "Delete Test Lead",
                "DELETE",
                f"leads/{self.test_lead_id}",
                200
            )
            if success:
                print("   Test lead deleted")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting NudgeLead API Tests")
        print(f"   Base URL: {self.base_url}")
        
        # Health checks
        self.test_health_endpoints()
        
        # Authentication flow
        if self.test_auth_registration():
            self.test_auth_login()
        
        # Try to get current user (might work with existing session)
        self.test_auth_me()
        
        # Lead management
        if self.test_leads_crud():
            # AI features
            self.test_ai_suggestions()
        
        # Cleanup
        self.test_cleanup()
        
        # Final results
        print(f"\n📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"   Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 80

def main():
    tester = NudgeLeadAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())