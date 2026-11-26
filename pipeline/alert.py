from __future__ import annotations

import json
import os
import sys
import urllib.request


def send_telegram_alert(message: str) -> bool:
    token = os.getenv("TG_TOKEN", "").strip()
    chat_id = os.getenv("TG_CHAT", "").strip()
    if not token or not chat_id:
        print(f"[alert] Telegram not configured; log only: {message}")
        return False

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    body = json.dumps({"chat_id": chat_id, "text": f"[Rhea Screener] {message}"}).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.status < 400


def main() -> int:
    msg = " ".join(sys.argv[1:]).strip() or "Pipeline failure alert"
    try:
        send_telegram_alert(msg)
        return 0
    except Exception as exc:
        print(f"[alert] Failed to send alert: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
