#!/usr/bin/env bash
#
# Prompt 14B — one-time (but safely re-runnable) hardening for a fresh
# Ubuntu 22.04/24.04 VPS. Run as root, once, right after provisioning:
#
#   ssh root@<vps-ip> 'bash -s' < ops/harden_server.sh
#
# or copy it over and run it directly on the box. Every step here is
# written to be idempotent -- re-running this script on an already-
# hardened box should change nothing and fail nothing.
#
# What this does, in order:
#   1. Creates a non-root sudo user ("deploy") if missing.
#   2. Installs the SSH public key passed as $1 into that user's
#      authorized_keys.
#   3. Disables SSH password auth and root password login via a
#      sshd_config.d drop-in (never edits sshd_config directly).
#   4. Enables UFW, allowing only SSH/80/443.
#   5. Turns on unattended-upgrades for security patches, with a
#      scheduled automatic reboot -- this is what "simulated reboot
#      recovers unattended" actually verifies; every service in
#      docker-compose.prod.yml / .staging.yml is already
#      restart: unless-stopped, and Docker's own daemon starts on boot
#      by default, so nothing else is needed for that part to work.
#   6. Installs Docker Engine + the Compose plugin.
#   7. Adds a swap file if none exists -- running two Postgres
#      instances, Redis, PgBouncer, backend, worker, frontend, and
#      Caddy simultaneously on a budget-tier VPS without swap risks an
#      OOM kill mid-deploy.
#
# Usage:
#   ./ops/harden_server.sh "ssh-ed25519 AAAA... you@yourhost"
#
# A known, structural gotcha this design sidesteps rather than patches:
# Docker manipulates iptables directly for any container port published
# to 0.0.0.0, which can bypass UFW rules entirely. Nothing in
# docker-compose.prod.yml / docker-compose.staging.yml publishes a host
# port at all -- only deploy/edge's Caddy binds 80/443, which UFW does
# correctly govern -- so this script does not install the community
# ufw-docker patch. If a future change ever adds a `ports:` entry to
# either app compose file, re-read this comment before assuming UFW is
# still enforcing anything for it.

set -euo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[harden] This script must run as root (use sudo or ssh root@host)." >&2
  exit 1
fi

DEPLOY_USER="deploy"
DEPLOY_PUBKEY="${1:-}"

echo "[harden] --- 1/7: deploy user ---"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
  usermod -aG sudo "$DEPLOY_USER"
  echo "[harden] Created user '$DEPLOY_USER' (sudo group)"
else
  echo "[harden] User '$DEPLOY_USER' already exists, skipping"
fi

echo "[harden] --- 2/7: SSH key ---"
if [[ -z "$DEPLOY_PUBKEY" ]]; then
  echo "[harden] No public key passed as \$1 -- skipping key install." >&2
  echo "[harden] Add one by hand before disabling password auth, or SSH access will be lost." >&2
else
  DEPLOY_HOME="/home/$DEPLOY_USER"
  install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$DEPLOY_HOME/.ssh"
  AUTH_KEYS="$DEPLOY_HOME/.ssh/authorized_keys"
  touch "$AUTH_KEYS"
  if ! grep -qxF "$DEPLOY_PUBKEY" "$AUTH_KEYS" 2>/dev/null; then
    echo "$DEPLOY_PUBKEY" >> "$AUTH_KEYS"
    echo "[harden] Installed public key for $DEPLOY_USER"
  else
    echo "[harden] Public key already present, skipping"
  fi
  chmod 600 "$AUTH_KEYS"
  chown "$DEPLOY_USER:$DEPLOY_USER" "$AUTH_KEYS"
fi

echo "[harden] --- 3/7: SSH hardening ---"
# A drop-in, not an in-place edit of sshd_config: re-writing this file
# with identical content is a true no-op, unlike grep-then-sed against
# the main config file, which is fragile to re-run and to manual edits
# made in between runs.
SSHD_DROPIN=/etc/ssh/sshd_config.d/99-indiscreener-hardening.conf
cat > "$SSHD_DROPIN" <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
EOF
if sshd -t; then
  systemctl reload sshd 2>/dev/null || systemctl reload ssh
  echo "[harden] SSH hardening applied and reloaded"
else
  echo "[harden] FAILED: sshd -t rejected the new config, NOT reloading (SSH access preserved)" >&2
  rm -f "$SSHD_DROPIN"
  exit 1
fi

echo "[harden] --- 4/7: firewall (UFW) ---"
if ! command -v ufw >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y -qq ufw
fi
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
echo "[harden] UFW enabled: SSH, 80, 443 only"

echo "[harden] --- 5/7: unattended security upgrades ---"
apt-get update -qq
apt-get install -y -qq unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
cat > /etc/apt/apt.conf.d/50unattended-upgrades-indiscreener <<'EOF'
Unattended-Upgrade::Allowed-Origins {
    "${distro_id}:${distro_codename}-security";
};
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "03:30";
EOF
echo "[harden] unattended-upgrades configured, auto-reboot at 03:30 if a security update needs it"

echo "[harden] --- 6/7: Docker ---"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  echo "[harden] Docker installed"
else
  echo "[harden] Docker already installed, skipping"
fi
usermod -aG docker "$DEPLOY_USER"
echo "[harden] $DEPLOY_USER added to the docker group"
echo "[harden] NOTE (not a bug to fix here): docker-group membership is root-equivalent on this host." >&2
echo "[harden] That's why the GitHub Environment required-reviewer rule, not user separation, is the" >&2
echo "[harden] real gate against an unintended production deploy -- see deploy-production.yml." >&2

echo "[harden] --- 7/7: swap ---"
if swapon --show | grep -q .; then
  echo "[harden] Swap already active, skipping"
else
  SWAP_FILE=/swapfile
  fallocate -l 2G "$SWAP_FILE"
  chmod 600 "$SWAP_FILE"
  mkswap "$SWAP_FILE" >/dev/null
  swapon "$SWAP_FILE"
  if ! grep -q "^$SWAP_FILE " /etc/fstab; then
    echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab
  fi
  echo "[harden] 2G swap file created and enabled"
fi

echo "[harden] Done. Log in as '$DEPLOY_USER' from now on -- root password/SSH login is disabled."
