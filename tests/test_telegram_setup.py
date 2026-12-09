"""End-to-end Telegram setup tests with the Bot API kept fully mocked."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import tempfile
import time
from dataclasses import dataclass

import pytest

# Configuration is read at module import time. Keep every test in an isolated DB.
_TEST_DATA = tempfile.mkdtemp(prefix="arst-telegram-tests-")
os.environ["NEXA_DATA_DIR"] = _TEST_DATA
os.environ["BASE_URL"] = "https://arst.example.test"
os.environ["ADMIN_EMAIL"] = "owner@example.test"
os.environ["ADMIN_PASSWORD"] = "test-owner-password-123"
os.environ["NEXA_SEED_DEMO"] = "0"

from fastapi.testclient import TestClient  # noqa: E402

from app import api_accounts  # noqa: E402
from app.config import create_token, decrypt, encrypt  # noqa: E402
from app.db import (  # noqa: E402
    Account,
    ActivityLog,
    Automation,
    Contact,
    Conversation,
    Message,
    SessionLocal,
    User,
    ensure_schema,
)
from app.main import app  # noqa: E402
from app.seed import _cleanup_legacy_demo, hash_password, init_db  # noqa: E402

BOT_TOKEN = "123456789:" + "A" * 30
BOT = {
    "id": 123456789,
    "is_bot": True,
    "first_name": "ARST Test Bot",
    "username": "arst_test_bot",
    "can_join_groups": True,
    "can_read_all_group_messages": False,
    "supports_inline_queries": False,
}


@dataclass
class FakeResponse:
    payload: dict
    status_code: int = 200

    @property
    def text(self) -> str:
        return str(self.payload)

    def json(self) -> dict:
        return self.payload


@pytest.fixture(scope="session", autouse=True)
def database() -> None:
    ensure_schema()
    init_db()


@pytest.fixture(autouse=True)
def clean_operational_data() -> None:
    with SessionLocal() as db:
        db.query(Message).delete()
        db.query(Conversation).delete()
        db.query(Contact).delete()
        db.query(Automation).delete()
        db.query(Account).delete()
        db.query(ActivityLog).delete()
        db.query(User).filter(User.role != "owner").delete()
        db.commit()


@pytest.fixture
def owner_headers() -> dict[str, str]:
    with SessionLocal() as db:
        owner = db.query(User).filter(User.role == "owner").one()
        token = create_token(owner.id, owner.email, owner.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def telegram_api(monkeypatch):
    state = {
        "get_me_ok": True,
        "set_webhook_ok": True,
        "send_ok": True,
        "webhook_url": "",
        "commands": [],
        "description": "",
        "short_description": "",
        "menu_button": {"type": "default"},
        "configure_fail_method": "",
        "calls": [],
    }

    def response_for(method: str, payload: dict | None = None) -> FakeResponse:
        state["calls"].append((method, payload or {}))
        if method == "getMe":
            if state["get_me_ok"]:
                return FakeResponse({"ok": True, "result": BOT})
            return FakeResponse({"ok": False, "description": "Unauthorized"}, 401)
        if method == "setWebhook":
            if state["set_webhook_ok"]:
                state["webhook_url"] = (payload or {}).get("url", "")
                return FakeResponse({"ok": True, "result": True, "description": "Webhook was set"})
            return FakeResponse({"ok": False, "description": "Bad webhook"}, 400)
        if method == "getWebhookInfo":
            return FakeResponse({
                "ok": True,
                "result": {
                    "url": state["webhook_url"],
                    "pending_update_count": 0,
                    "last_error_message": "",
                },
            })
        if method == state["configure_fail_method"]:
            return FakeResponse({"ok": False, "description": "Configuration rejected"}, 400)
        if method == "setMyCommands":
            state["commands"] = (payload or {}).get("commands", [])
            return FakeResponse({"ok": True, "result": True})
        if method == "getMyCommands":
            return FakeResponse({"ok": True, "result": state["commands"]})
        if method == "setMyDescription":
            state["description"] = (payload or {}).get("description", "")
            return FakeResponse({"ok": True, "result": True})
        if method == "getMyDescription":
            return FakeResponse({"ok": True, "result": {"description": state["description"]}})
        if method == "setMyShortDescription":
            state["short_description"] = (payload or {}).get("short_description", "")
            return FakeResponse({"ok": True, "result": True})
        if method == "getMyShortDescription":
            return FakeResponse({"ok": True, "result": {"short_description": state["short_description"]}})
        if method == "setChatMenuButton":
            state["menu_button"] = (payload or {}).get("menu_button", {})
            return FakeResponse({"ok": True, "result": True})
        if method == "getChatMenuButton":
            return FakeResponse({"ok": True, "result": state["menu_button"]})
        if method == "setMyDefaultAdministratorRights":
            return FakeResponse({"ok": True, "result": True})
        if method == "getChat":
            return FakeResponse({"ok": True, "result": {"id": -100987654321, "type": "channel", "title": "ARST Channel"}})
        if method == "getChatMember":
            return FakeResponse({"ok": True, "result": {"status": "administrator", "can_post_messages": True}})
        if method == "sendMessage":
            if state["send_ok"]:
                return FakeResponse({"ok": True, "result": {"message_id": 42}})
            return FakeResponse({"ok": False, "description": "Chat not found"}, 400)
        if method == "deleteWebhook":
            state["webhook_url"] = ""
            return FakeResponse({"ok": True, "result": True})
        raise AssertionError(f"Unexpected Telegram method: {method}")

    def method_from_url(url: str) -> str:
        assert BOT_TOKEN in url, "the mocked test token must be used"
        return url.rsplit("/", 1)[-1]

    def fake_get(url: str, **_kwargs) -> FakeResponse:
        return response_for(method_from_url(url))

    def fake_post(url: str, json: dict | None = None, **_kwargs) -> FakeResponse:
        return response_for(method_from_url(url), json)

    monkeypatch.setattr(api_accounts.httpx, "get", fake_get)
    monkeypatch.setattr(api_accounts.httpx, "post", fake_post)
    return state


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def connect(client: TestClient, headers: dict[str, str], **overrides):
    payload = {
        "bot_token": BOT_TOKEN,
        "title": "پشتیبانی تلگرام",
        "default_chat_id": "@arst_channel",
        **overrides,
    }
    return client.post("/api/accounts/telegram/connect", headers=headers, json=payload)


def telegram_update(
    client: TestClient,
    account_id: int,
    secret: str,
    text: str,
    *,
    user_id: int = 777,
    chat_id: int | None = None,
    chat_type: str = "private",
):
    update = {
        "update_id": abs(hash((text, user_id))) % 1_000_000,
        "message": {
            "message_id": 7,
            "chat": {"id": chat_id or user_id, "type": chat_type},
            "from": {"id": user_id, "first_name": "Sara", "username": "sara_test"},
            "text": text,
        },
    }
    return client.post(
        f"/api/webhooks/telegram/{account_id}",
        headers={"X-Telegram-Bot-Api-Secret-Token": secret},
        json=update,
    )


def test_inspect_verifies_without_persisting_or_echoing_token(client, owner_headers, telegram_api):
    response = client.post(
        "/api/accounts/telegram/inspect",
        headers=owner_headers,
        json={"bot_token": BOT_TOKEN},
    )

    assert response.status_code == 200
    assert response.json()["bot"]["username"] == BOT["username"]
    assert response.json()["webhook_ready"] is True
    assert BOT_TOKEN not in response.text
    with SessionLocal() as db:
        assert db.query(Account).count() == 0


def test_connect_encrypts_token_registers_webhook_and_sanitizes_response(client, owner_headers, telegram_api):
    response = connect(client, owner_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["ok"] is True
    assert body["account"]["status"] == "connected"
    assert body["account"]["handle"] == "@arst_test_bot"
    assert body["telegram"]["webhook"]["ok"] is True
    assert body["telegram"]["configuration"]["ok"] is True
    assert {item["command"] for item in telegram_api["commands"]} >= {"start", "help", "status", "id", "stop", "link"}
    assert telegram_api["menu_button"] == {"type": "commands"}
    assert BOT_TOKEN not in response.text
    assert "webhook_secret" not in response.text

    with SessionLocal() as db:
        account = db.query(Account).one()
        assert account.access_token != BOT_TOKEN
        assert decrypt(account.access_token) == BOT_TOKEN
        assert account.meta["webhook_secret"]
        assert account.meta["bot_id"] == str(BOT["id"])
        stored_secret = account.meta["webhook_secret"]
        account_id = account.id

    webhook_call = next(payload for method, payload in telegram_api["calls"] if method == "setWebhook")
    assert webhook_call["url"] == f"https://arst.example.test/api/webhooks/telegram/{account_id}"
    assert webhook_call["secret_token"] == stored_secret

    listed = client.get("/api/accounts", headers=owner_headers)
    assert listed.status_code == 200
    assert listed.json()[0]["has_access_token"] is True
    assert BOT_TOKEN not in listed.text
    assert stored_secret not in listed.text


def test_bot_profile_configuration_failure_is_visible_without_losing_valid_connection(client, owner_headers, telegram_api):
    telegram_api["configure_fail_method"] = "setMyDescription"

    response = connect(client, owner_headers)

    assert response.status_code == 201
    assert response.json()["account"]["status"] == "connected"
    assert response.json()["telegram"]["configuration"]["ok"] is False
    assert response.json()["telegram"]["configuration"]["code"] == "partial"
    assert any(
        item["name"] == "description" and item["ok"] is False
        for item in response.json()["telegram"]["configuration"]["results"]
    )
    with SessionLocal() as db:
        account = db.query(Account).one()
        assert account.meta["telegram_configuration_status"] == "partial"
        assert account.meta["telegram_configuration_errors"][0]["name"] == "description"
        assert account.meta["webhook_status"] == "active"


def test_duplicate_bot_is_rejected_without_creating_second_account(client, owner_headers, telegram_api):
    assert connect(client, owner_headers).status_code == 201
    duplicate = connect(client, owner_headers, title="Duplicate")

    assert duplicate.status_code == 409
    assert "already connected" in duplicate.json()["detail"]
    with SessionLocal() as db:
        assert db.query(Account).count() == 1


def test_invalid_token_does_not_persist_any_account(client, owner_headers, telegram_api):
    telegram_api["get_me_ok"] = False

    inspected = client.post(
        "/api/accounts/telegram/inspect",
        headers=owner_headers,
        json={"bot_token": BOT_TOKEN},
    )
    connected = connect(client, owner_headers)

    assert inspected.status_code == 422
    assert connected.status_code == 422
    with SessionLocal() as db:
        assert db.query(Account).count() == 0


def test_webhook_failure_is_visible_and_retry_recovers_same_account(client, owner_headers, telegram_api):
    telegram_api["set_webhook_ok"] = False
    connected = connect(client, owner_headers)

    assert connected.status_code == 201
    account_id = connected.json()["account"]["id"]
    assert connected.json()["telegram"]["webhook"]["code"] == "telegram_error"
    assert connected.json()["account"]["status"] == "error"

    telegram_api["set_webhook_ok"] = True
    recovered = client.post(f"/api/accounts/{account_id}/telegram/webhook", headers=owner_headers)
    assert recovered.status_code == 200
    assert recovered.json()["ok"] is True
    assert recovered.json()["account"]["status"] == "connected"


def test_https_missing_keeps_verified_bot_as_outbound_only(client, owner_headers, telegram_api, monkeypatch):
    monkeypatch.setattr(api_accounts, "BASE_URL", "")

    response = connect(client, owner_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["telegram"]["webhook"]["code"] == "needs_base_url"
    assert body["account"]["status"] == "pending"
    assert all(method != "setWebhook" for method, _ in telegram_api["calls"])
    with SessionLocal() as db:
        account = db.query(Account).one()
        assert decrypt(account.access_token) == BOT_TOKEN
        assert account.meta["webhook_status"] == "needs_base_url"


def test_blank_credential_update_preserves_encrypted_token(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    calls_before = len(telegram_api["calls"])

    response = client.put(
        f"/api/accounts/{account_id}",
        headers=owner_headers,
        json={"title": "نام جدید", "access_token": ""},
    )

    assert response.status_code == 200
    assert response.json()["title"] == "نام جدید"
    assert response.json()["has_access_token"] is True
    assert len(telegram_api["calls"]) == calls_before
    with SessionLocal() as db:
        assert decrypt(db.get(Account, account_id).access_token) == BOT_TOKEN


def test_failed_webhook_during_token_update_rolls_back_account_state(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    telegram_api["set_webhook_ok"] = False

    response = client.put(
        f"/api/accounts/{account_id}",
        headers=owner_headers,
        json={"access_token": BOT_TOKEN},
    )

    assert response.status_code == 422
    assert BOT_TOKEN not in response.text
    with SessionLocal() as db:
        account = db.get(Account, account_id)
        assert decrypt(account.access_token) == BOT_TOKEN
        assert account.status == "connected"
        assert account.meta["webhook_status"] == "active"


def test_status_and_real_send_test_use_the_connected_account(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]

    status_response = client.get(f"/api/accounts/{account_id}/telegram/status", headers=owner_headers)
    send_response = client.post(
        f"/api/accounts/{account_id}/send-test",
        headers=owner_headers,
        json={"to": "-100987654321", "text": "ARST delivery test"},
    )

    assert status_response.status_code == 200
    assert status_response.json()["code"] == "ready"
    assert status_response.json()["webhook"]["active"] is True
    assert send_response.status_code == 200
    assert send_response.json() == {"ok": True, "detail": "Delivered"}
    send_call = next(payload for method, payload in telegram_api["calls"] if method == "sendMessage")
    assert send_call == {"chat_id": "-100987654321", "text": "ARST delivery test"}
    with SessionLocal() as db:
        assert db.get(Account, account_id).meta["last_test_ok"] is True


def test_webhook_requires_per_account_secret_and_processes_inbound_message(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    with SessionLocal() as db:
        secret = db.get(Account, account_id).meta["webhook_secret"]

    update = {
        "update_id": 99,
        "message": {
            "message_id": 7,
            "chat": {"id": 777, "type": "private"},
            "from": {"id": 777, "first_name": "Sara", "username": "sara_test"},
            "text": "سلام ARST",
        },
    }
    missing = client.post(f"/api/webhooks/telegram/{account_id}", json=update)
    wrong = client.post(
        f"/api/webhooks/telegram/{account_id}",
        headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
        json=update,
    )
    accepted = client.post(
        f"/api/webhooks/telegram/{account_id}",
        headers={"X-Telegram-Bot-Api-Secret-Token": secret},
        json=update,
    )

    assert missing.status_code == 403
    assert wrong.status_code == 403
    assert accepted.status_code == 200
    assert accepted.json() == {"ok": True}
    with SessionLocal() as db:
        contact = db.query(Contact).one()
        conversation = db.query(Conversation).one()
        message = db.query(Message).filter(Message.direction == "in").one()
        assert contact.account_id == account_id
        assert contact.external_id == "777"
        assert conversation.account_id == account_id
        assert conversation.unread == 1
        assert message.body == "سلام ARST"
        assert message.direction == "in"


def test_bot_settings_and_live_diagnostics_are_applied_without_exposing_admin_ids(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]

    updated = client.put(
        f"/api/accounts/{account_id}/telegram/settings",
        headers=owner_headers,
        json={
            "description": "پشتیبانی رسمی مجموعه",
            "short_description": "پشتیبانی رسمی",
            "admin_user_ids": ["9001"],
        },
    )
    invalid_admin = client.put(
        f"/api/accounts/{account_id}/telegram/settings",
        headers=owner_headers,
        json={"description": "Valid", "short_description": "Valid", "admin_user_ids": ["not-a-number"]},
    )
    bypass = client.put(
        f"/api/accounts/{account_id}",
        headers=owner_headers,
        json={"meta": {"telegram_admin_ids": ["9999"], "webhook_status": "active"}},
    )
    diagnostics = client.get(f"/api/accounts/{account_id}/telegram/diagnostics", headers=owner_headers)
    listed = client.get("/api/accounts", headers=owner_headers)

    assert updated.status_code == 200
    assert invalid_admin.status_code == 422
    assert bypass.status_code == 200
    assert updated.json()["ok"] is True
    assert updated.json()["admin_user_ids"] == ["9001"]
    assert diagnostics.status_code == 200
    assert diagnostics.json()["settings"]["description"] == "پشتیبانی رسمی مجموعه"
    assert diagnostics.json()["settings"]["short_description"] == "پشتیبانی رسمی"
    assert diagnostics.json()["admin_user_ids"] == ["9001"]
    assert diagnostics.json()["destination"]["can_publish"] is True
    assert all(check["ok"] for check in diagnostics.json()["checks"])
    assert "telegram_admin_ids" not in listed.text
    assert "9001" not in listed.text


def test_public_and_sensitive_telegram_commands_follow_the_allowlist(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    with SessionLocal() as db:
        secret = db.get(Account, account_id).meta["webhook_secret"]

    help_response = telegram_update(client, account_id, secret, "/help")
    identity = telegram_update(client, account_id, secret, "/id")
    denied = telegram_update(client, account_id, secret, "/admin_status")
    client.put(
        f"/api/accounts/{account_id}/telegram/settings",
        headers=owner_headers,
        json={"description": "", "short_description": "", "admin_user_ids": ["777"]},
    )
    allowed = telegram_update(client, account_id, secret, "/admin_status")

    assert help_response.status_code == 200
    assert identity.status_code == 200
    assert denied.status_code == 200
    assert allowed.status_code == 200
    with SessionLocal() as db:
        replies = [message.body for message in db.query(Message).filter(Message.direction == "out").order_by(Message.id).all()]
    assert any("راهنمای ربات ARST" in reply for reply in replies)
    assert any("Telegram user ID: 777" in reply and "Chat ID: 777" in reply for reply in replies)
    assert any("فقط برای مدیران" in reply for reply in replies)
    assert any("وضعیت مدیریتی" in reply and "Webhook: active" in reply for reply in replies)


def test_arst_admin_can_link_telegram_identity_with_one_time_private_code(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    with SessionLocal() as db:
        secret = db.get(Account, account_id).meta["webhook_secret"]

    issued = client.post(f"/api/accounts/{account_id}/telegram/admin-link", headers=owner_headers)
    command = issued.json()["command"]
    rejected_in_group = telegram_update(
        client,
        account_id,
        secret,
        command,
        user_id=88001,
        chat_id=-10022,
        chat_type="supergroup",
    )
    linked = telegram_update(client, account_id, secret, command, user_id=88001)
    reused = telegram_update(client, account_id, secret, command, user_id=88001)
    admin_status = telegram_update(client, account_id, secret, "/admin_status", user_id=88001)
    diagnostics = client.get(f"/api/accounts/{account_id}/telegram/diagnostics", headers=owner_headers)
    listed = client.get("/api/accounts", headers=owner_headers)
    revoked = client.delete(f"/api/accounts/{account_id}/telegram/admin-links/88001", headers=owner_headers)
    denied_after_revoke = telegram_update(client, account_id, secret, "/admin_status", user_id=88001)
    diagnostics_after_revoke = client.get(f"/api/accounts/{account_id}/telegram/diagnostics", headers=owner_headers)

    assert issued.status_code == 200
    assert rejected_in_group.status_code == 200
    assert linked.status_code == 200
    assert reused.status_code == 200
    assert admin_status.status_code == 200
    assert diagnostics.json()["admin_user_ids"] == ["88001"]
    assert diagnostics.json()["linked_admins"][0]["email"] == "owner@example.test"
    assert revoked.status_code == 200
    assert denied_after_revoke.status_code == 200
    assert diagnostics_after_revoke.json()["admin_user_ids"] == []
    assert diagnostics_after_revoke.json()["linked_admins"] == []
    assert command not in listed.text
    assert "telegram_admin_link_secret" not in listed.text
    with SessionLocal() as db:
        replies = [message.body for message in db.query(Message).filter(Message.direction == "out").order_by(Message.id).all()]
        inbound = [message.body for message in db.query(Message).filter(Message.direction == "in").all()]
    assert command not in inbound
    assert inbound.count("/link [redacted]") == 3
    assert any("فقط در گفت‌وگوی خصوصی" in reply for reply in replies)
    assert any("پیوند خورد" in reply for reply in replies)
    assert any("قبلاً استفاده شده" in reply for reply in replies)
    assert any("وضعیت مدیریتی" in reply for reply in replies)


def test_role_link_loses_sensitive_access_when_arst_admin_is_deactivated(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    with SessionLocal() as db:
        account = db.get(Account, account_id)
        secret = account.meta["webhook_secret"]
        admin = User(
            email="telegram-admin@example.test",
            name="Telegram Admin",
            password_hash=hash_password("admin-password-123"),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        admin_id = admin.id
        admin_headers = {"Authorization": f"Bearer {create_token(admin.id, admin.email, admin.role)}"}

    issued = client.post(f"/api/accounts/{account_id}/telegram/admin-link", headers=admin_headers)
    telegram_update(client, account_id, secret, issued.json()["command"], user_id=99001)
    accepted = telegram_update(client, account_id, secret, "/admin_status", user_id=99001)
    with SessionLocal() as db:
        db.get(User, admin_id).is_active = False
        db.commit()
    denied = telegram_update(client, account_id, secret, "/admin_status", user_id=99001)
    diagnostics = client.get(f"/api/accounts/{account_id}/telegram/diagnostics", headers=owner_headers)

    assert issued.status_code == 200
    assert accepted.status_code == 200
    assert denied.status_code == 200
    assert diagnostics.json()["admin_user_ids"] == []
    assert diagnostics.json()["linked_admins"][0]["active"] is False
    with SessionLocal() as db:
        replies = [message.body for message in db.query(Message).filter(Message.direction == "out").order_by(Message.id).all()]
    assert any("وضعیت مدیریتی" in reply for reply in replies)
    assert replies[-1] == "این فرمان فقط برای مدیران پیوندخورده یا شناسه‌های مجاز فعال است."


def test_telegram_webhook_rejects_invalid_non_object_and_oversized_payloads(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    with SessionLocal() as db:
        secret = db.get(Account, account_id).meta["webhook_secret"]
    headers = {"X-Telegram-Bot-Api-Secret-Token": secret, "Content-Type": "application/json"}

    invalid_json = client.post(f"/api/webhooks/telegram/{account_id}", headers=headers, content=b"{")
    non_object = client.post(f"/api/webhooks/telegram/{account_id}", headers=headers, json=[])
    oversized = client.post(
        f"/api/webhooks/telegram/{account_id}",
        headers=headers,
        content=json.dumps({"padding": "x" * 1_000_000}).encode(),
    )

    assert invalid_json.status_code == 400
    assert non_object.status_code == 400
    assert oversized.status_code == 413


def test_delete_account_unregisters_telegram_webhook(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    assert telegram_api["webhook_url"].endswith(f"/api/webhooks/telegram/{account_id}")

    response = client.delete(f"/api/accounts/{account_id}", headers=owner_headers)

    assert response.status_code == 200
    assert response.json() == {"ok": True}
    assert telegram_api["webhook_url"] == ""
    assert any(
        method == "deleteWebhook" and payload == {"drop_pending_updates": False}
        for method, payload in telegram_api["calls"]
    )
    with SessionLocal() as db:
        assert db.get(Account, account_id) is None


def test_member_cannot_manage_telegram_bot(client, owner_headers, telegram_api):
    account_id = connect(client, owner_headers).json()["account"]["id"]
    calls_before = len(telegram_api["calls"])
    with SessionLocal() as db:
        owner = db.query(User).filter(User.role == "owner").one()
        token = create_token(owner.id, owner.email, "member")
    headers = {"Authorization": f"Bearer {token}"}

    inspected = client.post("/api/accounts/telegram/inspect", headers=headers, json={"bot_token": BOT_TOKEN})
    connected = connect(client, headers)
    diagnostics = client.get(f"/api/accounts/{account_id}/telegram/diagnostics", headers=headers)
    settings = client.put(
        f"/api/accounts/{account_id}/telegram/settings",
        headers=headers,
        json={"description": "No", "short_description": "No", "admin_user_ids": ["777"]},
    )
    admin_link = client.post(f"/api/accounts/{account_id}/telegram/admin-link", headers=headers)
    unlink = client.delete(f"/api/accounts/{account_id}/telegram/admin-links/777", headers=headers)

    assert inspected.status_code == 403
    assert connected.status_code == 403
    assert diagnostics.status_code == 403
    assert settings.status_code == 403
    assert admin_link.status_code == 403
    assert unlink.status_code == 403
    assert len(telegram_api["calls"]) == calls_before


def test_member_can_manage_only_own_profile_and_v2_team_is_private(client):
    with SessionLocal() as db:
        member = User(
            email="member@example.test",
            name="Member",
            password_hash=hash_password("member-password-123"),
            role="member",
            is_active=True,
            avatar_color="#22c55e",
        )
        db.add(member)
        db.commit()
        db.refresh(member)
        member_id = member.id
        owner_id = db.query(User).filter(User.role == "owner").one().id
        token = create_token(member.id, member.email, member.role)
    headers = {"Authorization": f"Bearer {token}"}

    state = client.get("/api/v2/state", headers=headers)
    renamed = client.put(f"/api/users/{member_id}", headers=headers, json={"name": "Real Member"})
    password = client.post(f"/api/users/{member_id}/password", headers=headers, json={"password": "new-password-123"})
    forbidden = client.put(f"/api/users/{owner_id}", headers=headers, json={"name": "No"})

    assert state.status_code == 200
    assert state.json()["demo"] is False
    assert state.json()["user"]["id"] == member_id
    assert [row["id"] for row in state.json()["team"]] == [member_id]
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Real Member"
    assert password.status_code == 200
    assert forbidden.status_code == 403


def test_legacy_demo_cleanup_removes_only_untouched_placeholders():
    with SessionLocal() as db:
        db.add_all([
            Account(platform="instagram", mode="official", title="ARST Brand", handle="@arst.brand", external_id="ig_17841400000000000"),
            Account(platform="telegram", mode="official", title="ARST Channel", handle="@nexa_channel", external_id="real", access_token=encrypt(BOT_TOKEN)),
            Automation(name="خوش‌آمدگویی", account_id=None, trigger_type="welcome", hits=0),
        ])
        db.commit()
        _cleanup_legacy_demo(db)

    with SessionLocal() as db:
        accounts = db.query(Account).all()
        assert len(accounts) == 1
        assert accounts[0].platform == "telegram"
        assert decrypt(accounts[0].access_token) == BOT_TOKEN
        assert db.query(Automation).count() == 0
        assert db.query(ActivityLog).filter(ActivityLog.action == "system.demo_cleanup").count() == 1


def test_network_diagnostics_never_echo_bot_token(client, owner_headers, monkeypatch):
    def fail_with_sensitive_url(*_args, **_kwargs):
        raise RuntimeError(f"timeout while requesting https://api.telegram.org/bot{BOT_TOKEN}/getMe")

    monkeypatch.setattr(api_accounts.httpx, "get", fail_with_sensitive_url)
    response = client.post(
        "/api/accounts/telegram/inspect",
        headers=owner_headers,
        json={"bot_token": BOT_TOKEN},
    )

    assert response.status_code == 422
    assert BOT_TOKEN not in response.text
    assert "[redacted]" in response.text


def test_slack_webhook_requires_and_verifies_hmac(client, monkeypatch):
    body = json.dumps({"type": "url_verification", "challenge": "verified-challenge"}).encode()
    monkeypatch.delenv("SLACK_SIGNING_SECRET", raising=False)
    missing = client.post("/api/webhooks/slack", content=body, headers={"Content-Type": "application/json"})
    assert missing.status_code == 503

    secret = "slack-signing-secret"
    timestamp = str(int(time.time()))
    digest = hmac.new(secret.encode(), b"v0:" + timestamp.encode() + b":" + body, hashlib.sha256).hexdigest()
    monkeypatch.setenv("SLACK_SIGNING_SECRET", secret)
    wrong = client.post(
        "/api/webhooks/slack",
        content=body,
        headers={"Content-Type": "application/json", "X-Slack-Request-Timestamp": timestamp, "X-Slack-Signature": "v0=wrong"},
    )
    accepted = client.post(
        "/api/webhooks/slack",
        content=body,
        headers={"Content-Type": "application/json", "X-Slack-Request-Timestamp": timestamp, "X-Slack-Signature": f"v0={digest}"},
    )
    assert wrong.status_code == 403
    assert accepted.status_code == 200
    assert accepted.text == "verified-challenge"


def test_meta_webhook_is_disabled_without_secret_and_rejects_bad_signature(client):
    body = json.dumps({"object": "unknown", "entry": [{}]}).encode()
    app.state.meta_secret = ""
    missing = client.post("/api/webhooks/meta", content=body, headers={"Content-Type": "application/json"})
    assert missing.status_code == 503

    app.state.meta_secret = "meta-secret"
    wrong = client.post(
        "/api/webhooks/meta",
        content=body,
        headers={"Content-Type": "application/json", "X-Hub-Signature-256": "sha256=wrong"},
    )
    assert wrong.status_code == 403
