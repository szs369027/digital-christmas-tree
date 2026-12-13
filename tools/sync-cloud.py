from pathlib import Path
root = Path(__file__).resolve().parents[1]
p = root / 'prototype/index.html'
s = p.read_text(encoding='utf-8')
start = s.index('  // Included inside the application closure')
end = s.index('\n  init();\n})();', start)
s = s[:start] + (root / 'cloud-workspaces.js').read_text(encoding='utf-8').rstrip() + '\n' + s[end:]
for field in ['to', 'from', 'greet', 'body']:
    s = s.replace('if (data.letter.' + field + ')', "if (typeof data.letter." + field + " === 'string')")
s = s.replace('id="eCancel">取消', 'id="eCancel">关闭')
s = s.replace("  function exitEdit() {\n", "  function exitEdit() {\n    applyLetterUI();\n", 1) if '  function exitEdit() {\n    applyLetterUI();' not in s else s
p.write_text(s, encoding='utf-8')
