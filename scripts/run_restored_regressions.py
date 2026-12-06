"""Run restored, already committed tests against an isolated checkout."""
import json
import os
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
paths = json.loads((root / "scripts" / "restored_regression_manifest.json").read_text())
shard = int(sys.argv[1])
total = 8
if not 0 <= shard < total or not isinstance(paths, list):
    raise SystemExit("Invalid test shard")
selected = [p for i, p in enumerate(paths) if i % total == shard]
failures = []
for path in selected:
    if not isinstance(path, str) or not path.startswith("tests/") or not path.endswith(".cjs") or ".." in path:
        raise SystemExit("Unsafe test manifest entry")
    print("RUN", path, flush=True)
    try:
        result = subprocess.run(["node", path], cwd=root, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, timeout=120)
        if result.returncode:
            failures.append((path, "exit " + str(result.returncode)))
            print("FAIL", path, "\\n", result.stdout[-5000:], flush=True)
        else:
            print("PASS", path, flush=True)
    except subprocess.TimeoutExpired:
        failures.append((path, "timeout"))
        print("FAIL", path, "timed out", flush=True)
print("SHARD", shard, "CASES", len(selected), "FAILURES", len(failures), flush=True)
for path, reason in failures:
    print("FAILED_CASE", path, reason, flush=True)
if failures:
    raise SystemExit(1)
