"""Bridge adapters — pluggable platform transports for the Nexa bridge."""
from .base import BaseAdapter, AdapterError, AdapterResult
from .instagram import InstagramAdapter
from .telegram import TelegramAdapter
from .whatsapp import WhatsAppAdapter


_REGISTRY = {
    "instagram": InstagramAdapter,
    "telegram": TelegramAdapter,
    "whatsapp": WhatsAppAdapter,
}


def for_platform(platform: str) -> BaseAdapter:
    cls = _REGISTRY.get((platform or "").lower())
    if cls is None:
        raise AdapterError(f"no bridge adapter for platform {platform!r}")
    return cls()


def supported_platforms() -> list[str]:
    return sorted(_REGISTRY)
