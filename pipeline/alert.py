from __future__ import annotations

import json
import os
import sys
import urllib.request


def send_telegram_alert(message: str) -> bool:
    token = os.getenv("TG_TOKEN", "").strip()
    chat_id = os.getenv("TG_CHAT", "").strip()
    if not token or not chat_id:
        print("[alert] Telegram credentials are missing; alert not delivered.", file=sys.stderr)
        return False

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    body = json.dumps({"chat_id": chat_id, "text": f"[Indiscreener] {message}"}).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        if not 200 <= resp.status < 300:
            return False
        result = json.loads(resp.read())
        return isinstance(result, dict) and result.get("ok") is True


def main() -> int:
    msg = " ".join(sys.argv[1:]).strip() or "Pipeline failure alert"
    try:
        if not send_telegram_alert(msg):
            print("[alert] Telegram did not confirm delivery.", file=sys.stderr)
            return 1
        print("[alert] Telegram accepted alert.")
        return 0
    except Exception as exc:
        # HTTP exceptions can include the request URL, which embeds the bot token.
        print(f"[alert] Failed to send alert ({type(exc).__name__}).", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
