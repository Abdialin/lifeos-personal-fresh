"""Synthetic-only merge probe. No branch updates or production operations."""
import base64
import json
import re
import subprocess
import tempfile
from pathlib import Path

pattern = re.compile(r'^<<<<<<< [^\\n]*\\n(.*?)^\\|\\|\\|\\|\\|\\|\\| [^\\n]*\\n(.*?)^=======\\n(.*?)^>>>>>>> [^\\n]*(?:\\n|$)', re.M | re.S)
tokens = re.compile(r'\\r\\n|\\n|[^\\S\\r\\n]+|[A-Za-z_$][\\w$]*|\\d+(?:\\.\\d+)?|.', re.S)
paths = subprocess.check_output(['git', 'diff', '--name-only', '--diff-filter=U'], text=True).splitlines()
show = {'index.html', 'server.py', 'track_concept_a.js', 'track_concept_a.css',
        'personal_goals_visual_v161.js', 'personal_plan_overview_v1.js',
        'personal_ongoing_timer_v86.js', 'personal_structure_v14.js',
        'personal_insights_live_v1.js', 'personal_insights_live_v1.css',
        'personal_my_life_hub_v1.css'}
resolved = 0

def encoded(value):
    return ''.join(base64.b64encode(t.encode()).decode() + '\\n' for t in tokens.findall(value))

def merge_block(match):
    global resolved
    with tempfile.TemporaryDirectory(prefix='lifeos-merge-probe-') as tmp:
        files = [Path(tmp) / str(i) for i in range(3)]
        for file, value in zip(files, match.groups()):
            file.write_text(encoded(value), encoding='ascii')
        result = subprocess.run(['git', 'merge-file', '-p', '--diff3', *map(str, files)],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if result.returncode != 0:
            return match.group(0)
        try:
            combined = ''.join(base64.b64decode(line, validate=True).decode('utf-8')
                               for line in result.stdout.splitlines())
        except Exception:
            return match.group(0)
        resolved += 1
        return combined

for name in paths:
    path = Path(name)
    if not path.is_file():
        print('PROBE_PATH_MISSING', name)
        continue
    text = path.read_text(encoding='utf-8')
    before = text.count('<<<<<<< ')
    output = pattern.sub(merge_block, text)
    remaining = output.count('<<<<<<< ')
    print('PROBE_FILE', name, 'before', before, 'remaining', remaining, flush=True)
    if name in show:
        payload = json.dumps(output, ensure_ascii=True)
        for offset in range(0, len(payload), 4000):
            print('LIFEOS_MERGE_FILE|' + name + '|' + str(offset // 4000).zfill(6) + '|' + payload[offset:offset+4000])
print('PROBE_RESOLVED_BLOCKS', resolved)
print('PROBE_ONLY: Results require manual review and complete regression; nothing was committed or deployed.')
