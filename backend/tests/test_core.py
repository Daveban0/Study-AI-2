from app.auth import make_token, password_hasher
from app.core.config import settings
from app.main import app
from app.models import User
from app.auth import UserOutput
import jwt


def test_core_api_routes_are_registered():
    paths = {route.path for route in app.routes}
    assert "/api/auth/register" in paths
    assert "/api/auth/login" in paths
    assert "/api/ai/chat" in paths
    assert "/api/ai/vision" in paths
    assert "/api/notes" in paths
    assert "/api/tasks" in paths
    assert "/api/quizzes/generate" in paths
    assert "/api/admin/overview" in paths


def test_password_is_hashed_and_verifiable():
    raw = "test-password-12345"
    hashed = password_hasher.hash(raw)
    assert hashed != raw
    assert password_hasher.verify(raw, hashed)


def test_user_token_contains_user_id_and_expiry():
    user = User(id=42, email="student@example.com", display_name="Student", password_hash="not-used")
    token = make_token(user)
    payload = jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"])
    assert payload["sub"] == "42"
    assert "exp" in payload


def test_user_output_reads_orm_attributes():
    user = User(id=7, email="student@example.com", display_name="Learner", password_hash="hash")
    output = UserOutput.model_validate(user)
    assert output.id == 7
    assert output.display_name == "Learner"
