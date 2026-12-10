
import os, tempfile, unittest
from fastapi.testclient import TestClient
from server import app

class AccountTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["BUDGET_DB"] = self.tmp.name + "/budget.sqlite3"
        self.addCleanup(self.tmp.cleanup)
        self.addCleanup(os.environ.pop, "BUDGET_DB")
        self.a, self.b = TestClient(app), TestClient(app)
        self.password = "synthetic example 16"
        self.details = dict(email="first@example.test", password=self.password)

    def test_accounts_isolate_data_and_login_restores_it(self):
        self.assertEqual(self.a.get("/api/state").status_code, 401)
        register = self.a.post("/api/register", json=self.details)
        self.assertEqual(register.status_code, 200)
        self.assertIn("HttpOnly",register.headers["set-cookie"])
        self.assertIn("SameSite=strict",register.headers["set-cookie"])
        state = self.a.get("/api/state").json()
        state["data"]["entries"].append(dict(id="1",memo="Test food",amount=45000,date="2026-12-10",cat="Food",kind="Expense"))
        update = dict(data=state["data"],rev=state["rev"])
        self.assertEqual(self.a.put("/api/state",json=update).json(), {"rev":1})
        self.assertEqual(self.a.put("/api/state",json=update).status_code,409)
        self.assertEqual(self.b.post("/api/register",json=dict(email="second@example.test",password=self.password)).status_code,200)
        self.assertEqual(self.b.get("/api/state").json()["data"]["entries"],[])
        self.assertEqual(self.a.post("/api/logout",json={}).status_code,200)
        self.assertEqual(self.a.get("/api/state").status_code,401)
        self.assertEqual(self.a.post("/api/login",json=self.details).status_code,200)
        self.assertEqual(self.a.get("/api/state").json()["data"]["entries"][0]["amount"],45000)

    def test_rejects_wrong_password_cross_site_and_invalid_record(self):
        self.assertEqual(self.a.post("/api/register",json=self.details,headers={"Origin":"https://example.invalid"}).status_code,403)
        self.assertEqual(self.a.post("/api/register",json=self.details).status_code,200)
        self.assertEqual(self.b.post("/api/login",json={**self.details,"password":"different password 123"}).status_code,401)
        state=self.a.get("/api/state").json()
        state["data"]["limits"]={"2026-14":{"Food":1200}}
        self.assertEqual(self.a.put("/api/state",json=dict(data=state["data"],rev=0)).status_code,422)
        self.assertEqual(self.a.get("/api/state").json()["data"]["limits"],{})
