"""Read-only tracked-source inventory and syntax audit; no production HTTP or indexing requests."""
import ast
import collections
import gzip
import hashlib
import json
import pathlib
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]

class HtmlProbe(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.jsonld = False
        self.parts = []
        self.blocks = []
    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            self.jsonld = dict(attrs).get('type', '').lower() == 'application/ld+json'
            self.parts = []
    def handle_data(self, data):
        if self.jsonld:
            self.parts.append(data)
    def handle_endtag(self, tag):
        if tag == 'script' and self.jsonld:
            self.blocks.append(''.join(self.parts))
            self.jsonld = False

def main():
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode('utf-8').split('\0')
    paths = sorted(set(filter(None, names)))
    rows = []
    for name in paths:
        path = ROOT / name
        ext = path.suffix.lower()
        row = {'path': name, 'type': ext or path.name, 'checks': [], 'issues': []}
        rows.append(row)
        try:
            if not path.is_file() or path.is_symlink():
                row['issues'].append('missing_or_nonregular_tracked_file')
                continue
            data = path.read_bytes()
            row['bytes'] = len(data)
            row['sha256'] = hashlib.sha256(data).hexdigest()
            row['checks'].append('readable')
            if ext in {'.js', '.cjs', '.mjs'}:
                result = subprocess.run(['node', '--check', str(path)], cwd=ROOT, capture_output=True, timeout=30)
                row['checks'].append('javascript_syntax')
                if result.returncode:
                    row['issues'].append('javascript_syntax_error')
            elif ext == '.py':
                ast.parse(data, filename=name)
                row['checks'].append('python_syntax')
            elif ext == '.json':
                duplicates = []
                def pairs(items):
                    obj = {}
                    for key, value in items:
                        if key in obj:
                            duplicates.append(key)
                        obj[key] = value
                    return obj
                def invalid_constant(value):
                    raise ValueError('nonstandard JSON constant')
                json.loads(data, object_pairs_hook=pairs, parse_constant=invalid_constant)
                row['checks'].append('json_syntax_and_unique_keys')
                if duplicates:
                    row['issues'].append('duplicate_json_keys')
            elif ext in {'.xml', '.svg'}:
                ET.fromstring(data)
                row['checks'].append('xml_syntax')
            elif ext in {'.yaml', '.yml'}:
                result = subprocess.run(['ruby', '-rpsych', '-e', 'Psych.parse_file(ARGV.fetch(0))', str(path)], cwd=ROOT, capture_output=True, timeout=30)
                row['checks'].append('yaml_syntax')
                if result.returncode:
                    row['issues'].append('yaml_syntax_error')
            elif ext == '.html':
                probe = HtmlProbe()
                probe.feed(data.decode('utf-8'))
                probe.close()
                for block in probe.blocks:
                    json.loads(block)
                if probe.jsonld:
                    row['issues'].append('unclosed_jsonld_script')
                row['checks'].append('html_parser_and_embedded_jsonld_syntax')
                row['jsonld_blocks'] = len(probe.blocks)
            elif ext == '.gz':
                with gzip.open(path, 'rb') as stream:
                    while stream.read(1024 * 1024):
                        pass
                row['checks'].append('gzip_integrity')
            elif ext in {'.md', '.txt', '.css', '.sql', '.csv'} or path.name in {'Dockerfile', '.dockerignore'}:
                data.decode('utf-8')
                row['checks'].append('utf8')
            else:
                row['checks'].append('binary_inventory_only')
        except Exception as error:
            row['issues'].append(type(error).__name__)
            line = getattr(error, 'lineno', None)
            if line is not None:
                row['error_line'] = line
    failed = [row for row in rows if row['issues']]
    report = {
        'scope': 'tracked-file inventory and format/syntax checks only; not runtime, content-quality, security or Naver indexing certification',
        'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
        'tracked': len(paths), 'checked': len(rows), 'failed': len(failed),
        'types': dict(collections.Counter(row['type'] for row in rows)),
        'checks': dict(collections.Counter(check for row in rows for check in row['checks'])),
        'issues': dict(collections.Counter(issue for row in failed for issue in row['issues'])),
        'files': rows,
    }
    (ROOT / 'repository-source-audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k != 'files'}, ensure_ascii=False, indent=2))
    for row in failed:
        print('FAIL', row['path'], ','.join(row['issues']))
    return 1 if failed or not paths else 0

if __name__ == '__main__':
    sys.exit(main())
