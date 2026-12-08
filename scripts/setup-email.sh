#!/usr/bin/env bash
# One-time setup: send sign-up and password-reset emails through Gmail.
# Asks for the Gmail address and its app password (typing is hidden), then
# applies the hosted auth settings, including the 6-digit code templates.
# Nothing is saved to disk.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Our Little World: email setup"
echo
read -r -p "Gmail address that will send the emails: " SMTP_USER
read -r -s -p "Its 16-character app password (typing is hidden): " SMTP_PASS
echo
SMTP_PASS="${SMTP_PASS// /}" # Google shows it in groups of four; spaces don't matter

if [[ ! "$SMTP_USER" =~ ^[^@[:space:]]+@gmail\.com$ ]]; then
  echo "That doesn't look like a Gmail address." >&2
  exit 1
fi
if [[ ${#SMTP_PASS} -ne 16 ]]; then
  echo "App passwords are 16 letters; got ${#SMTP_PASS}. Please try again." >&2
  exit 1
fi

export SMTP_USER SMTP_PASS
echo
echo "Checking the login with Gmail..."
if ! python3 - <<'PY'
import os, smtplib, ssl, sys
try:
    s = smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context(), timeout=20)
except Exception as e:
    print(f"Couldn't reach Gmail: {type(e).__name__}", file=sys.stderr)
    sys.exit(2)
try:
    s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
except Exception:
    sys.exit(1)  # Gmail either says 535 or just hangs up on a bad login
s.quit()
PY
then
  echo "Gmail didn't accept that address and app password." >&2
  echo "Make sure the app password was created while signed in as $SMTP_USER," >&2
  echo "at myaccount.google.com/apppasswords, then run this again." >&2
  exit 1
fi
echo "Gmail accepted the login."
echo
echo "Saving the email settings to Supabase..."
npx supabase config push --remote --yes > /tmp/olw-email-setup.log 2>&1 || {
  echo "Something went wrong. Details: /tmp/olw-email-setup.log" >&2
  exit 1
}
grep -v "$SMTP_PASS" /tmp/olw-email-setup.log > /tmp/olw-email-setup.clean.log || true
mv /tmp/olw-email-setup.clean.log /tmp/olw-email-setup.log
echo "Done. Emails will now come from $SMTP_USER with a 6-digit code."
