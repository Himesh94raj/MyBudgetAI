"""Optional integration test. Use a disposable PostgreSQL database."""
import os
import unittest
import uuid

from fastapi.testclient import TestClient
from server import app


@unittest.skipUnless(os.getenv("DATABASE_URL"), "Set DATABASE_URL to a disposable PostgreSQL database")
class PostgresAccounts(unittest.TestCase):
    def test_reconnect_isolation_and_conflicting_saves(self):
        first = TestClient(app, base_url="https://testserver")
        second = TestClient(app, base_url="https://testserver")
        account = dict(email=f"{uuid.uuid4().hex}@example.test", password="synthetic password 02468")
        other = dict(email=f"{uuid.uuid4().hex}@example.test", password="different password 24680")
        self.assertEqual(first.post("/api/register", json=account).status_code, 200)
        state = first.get("/api/state").json()
        self.assertEqual(state["rev"], 0)
        state["data"]["entries"].append(dict(id="expense-1",date="2026-12-10",memo="Food",kind="Expense",cat="Food",amount=45000))
        update = dict(data=state["data"], rev=state["rev"])
        self.assertEqual(first.put("/api/state", json=update).json(), {"rev":1})
        self.assertEqual(first.put("/api/state", json=update).status_code, 409)
        self.assertEqual(second.post("/api/register", json=other).status_code, 200)
        self.assertEqual(second.get("/api/state").json()["data"]["entries"], [])
        self.assertEqual(second.post("/api/logout", json={}).status_code, 200)
        self.assertEqual(second.post("/api/login", json=account).status_code, 200)
        self.assertEqual(second.get("/api/state").json()["data"]["entries"][0]["amount"], 45000)
        self.assertEqual(second.post("/api/register", json=account).status_code, 409)
