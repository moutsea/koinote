"""Exercise the origin access and error logs with real Caddy in isolated Docker."""
from pathlib import Path
import argparse
import json
import shlex
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument('--ssh', help='Optional Docker host reached over an existing SSH configuration')
args = parser.parse_args()
source = Path(__file__).resolve().parents[1].joinpath('deploy/Caddyfile').read_text()
# Keep the production routing and log directives together. Substitute local endpoints
# and use a mock upstream which accepts a pageview only with its abuse-control headers.
fixture = (source.replace('api.koinote.app {', 'http://127.0.0.1:18090 {')
           .replace('127.0.0.1:8080', '127.0.0.1:18091')
           .replace('/data/access-safe.log', '/tmp/access-safe.log'))
fixture += """
http://127.0.0.1:18091 {
    @valid {
        method POST
        path /api/analytics/pageviews
        header X-Forwarded-For 192.0.2.42
        header User-Agent Pageview-UA-CANARY
    }
    respond @valid 204
    abort /probe
}
"""
script = r'''
set -eu
export BACKEND_ORIGIN_TOKEN=ORIGIN_CREDENTIAL_CANARY
cat > /tmp/Caddyfile
caddy run --config /tmp/Caddyfile --adapter caddyfile > /tmp/probe.log 2>&1 &
child=$!
trap 'kill "$child" 2>/dev/null || true; wait "$child" 2>/dev/null || true' EXIT
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  wget -q -O /dev/null \
    --header 'CF-Connecting-IP: 192.0.2.7' -U Ordinary-UA \
    --header 'X-Koinote-Internal-Token: INTERNAL_CREDENTIAL_CANARY' \
    --header 'X-Koinote-Origin-Token: ORIGIN_CREDENTIAL_CANARY' \
    --header 'Cookie: secret=COOKIE_CREDENTIAL_CANARY' \
    'http://127.0.0.1:18090/probe?code=QUERY_CREDENTIAL_CANARY' 2>/dev/null || true
  if grep -q '"status":502' /tmp/probe.log; then break; fi
  sleep 0.1
done
wget -S -O /dev/null --post-data '{}' \
  --header 'X-Koinote-Origin-Token: ORIGIN_CREDENTIAL_CANARY' \
  --header 'CF-Connecting-IP: 192.0.2.42' \
  -U Pageview-UA-CANARY http://127.0.0.1:18090/api/analytics/pageviews 2>/tmp/response
grep -q ' 204 ' /tmp/response
cat /tmp/probe.log /tmp/access-safe.log
'''
command = ['docker', 'run', '--rm', '-i', '--network', 'none', '--entrypoint', 'sh',
           'caddy:2-alpine', '-c', script]
if args.ssh:
    command = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', args.ssh,
               shlex.join(command)]
result = subprocess.run(command, input=fixture, capture_output=True, text=True, timeout=60)
assert result.returncode == 0, result.stderr
assert '192.0.2.42' not in result.stdout and 'Pageview-UA-CANARY' not in result.stdout, 'Pageview client IP or User-Agent reached a log'
assert 'CREDENTIAL_CANARY' not in result.stdout, 'Credential/query leaked into log'
entries = []
for line in result.stdout.splitlines():
    try:
        entry = json.loads(line)
    except ValueError:
        continue
    if 'request' in entry:
        entries.append(entry)
assert any('error' in entry.get('logger', '') for entry in entries), 'Runtime error not exercised'
assert any('access' in entry.get('logger', '') and entry.get('forwarded_client_ip') == '192.0.2.7'
           and entry.get('user_agent') == 'Ordinary-UA' for entry in entries), 'Ordinary access log lost its fields'
for entry in entries:
    assert 'headers' not in entry['request']
    assert 'resp_headers' not in entry
    assert entry['request']['uri'] == '/probe' and entry['status'] == 502
print('Caddy forwarded pageview abuse-control headers for HTTP 204 without logging them; ordinary HTTP 502 logs stayed redacted.')
