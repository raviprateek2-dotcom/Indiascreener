from locust import HttpUser, between, task


class ScreenerUser(HttpUser):
    # Simulate realistic user wait times between tasks
    wait_time = between(1, 5)

    @task(3)
    def test_screener_metrics(self):
        # This endpoint was flagged for potential missing caching or overhead
        self.client.get("/api/v1/screener/metrics")

    @task(1)
    def test_auth_login_brute(self):
        # This simulates brute force login to trigger the OOM condition in Audit service
        self.client.post(
            "/api/v1/auth/login", json={"email": "test@example.com", "password": "wrongpassword123"}
        )

    @task(2)
    def test_screener_discover(self):
        self.client.get("/api/v1/screener/discover?limit=10&offset=0")
