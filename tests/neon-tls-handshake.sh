#!/bin/sh
# Only TLS handshakes; no credentials, SQL or user data are sent.
set -eu
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT HUP INT TERM
for host in ep-royal-surf-bgxlm5qa.c-9.eu-central-1.aws.neon.tech ep-royal-surf-bgxlm5qa-pooler.c-9.eu-central-1.aws.neon.tech; do
  if ! timeout 30 openssl s_client -starttls postgres -connect "$host:5432" -servername "$host" -verify_hostname "$host" -verify_return_error -CAfile /etc/ssl/certs/ca-certificates.crt -brief </dev/null >"$work_dir/valid" 2>&1; then
    printf '%s\n' 'FAIL: verified Neon TLS handshake did not complete.'
    cat "$work_dir/valid"
    exit 1
  fi
  if timeout 30 openssl s_client -starttls postgres -connect "$host:5432" -servername "$host" -verify_hostname wrong.invalid -verify_return_error -CAfile /etc/ssl/certs/ca-certificates.crt -brief </dev/null >"$work_dir/invalid" 2>&1; then
    printf '%s\n' 'FAIL: incorrect hostname unexpectedly passed verification.'
    exit 1
  fi
  if ! grep -qi 'hostname mismatch' "$work_dir/invalid"; then
    printf '%s\n' 'FAIL: incorrect-host test did not report a hostname mismatch.'
    cat "$work_dir/invalid"
    exit 1
  fi
  printf '%s\n' 'PASS: endpoint certificate verified; wrong hostname rejected.'
done
