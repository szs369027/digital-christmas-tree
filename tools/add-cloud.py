from pathlib import Path

root = Path(__file__).resolve().parents[1]
p = root / 'prototype/index.html'
s = p.read_text(encoding='utf-8')
def replace(a, b):
    global s
    assert a in s, a
    s = s.replace(a, b, 1)

replace('  var LS_KEY =', "  /* Cloud workspaces are isolated by work ID; visitor pages never load local letters. */\n  var LS_KEY =")
replace("    loadLocalConfig();", "    // Cloud documents are loaded below, never from another workspace's local letter.")
replace("  function saveLocalConfig() {", "  function saveLocalConfig() {\n    cloudDirty();\n    if (cloud.applying || !cloud.editable) return;")
replace("localStorage.setItem(LS_KEY,", "localStorage.setItem(LS_KEY + ':' + cloud.id,")
replace("  function enterEdit() {", "  function enterEdit() {\n    if (!cloud.editable) return;")
replace("  function saveEdit() {", "  function saveEdit() {\n    if (!cloud.editable) return;")
replace("toast('信已保存到本机', 1800);", "toast('信件已更新，正在自动保存到云端', 1800);")
replace("    var files = Array.prototype.slice.call(e.target.files || []).slice(0, 8);", "    if (!cloud.editable) return;\n    var files = Array.prototype.slice.call(e.target.files || []).slice(0, 8);")
replace("    toast(ok ? ('已挂上 '", "    cloudDirty();\n    toast(ok ? ('已挂上 '")
replace("    var files = Array.prototype.slice.call(e.dataTransfer.files || []);", "    if (!cloud.editable) return;\n    var files = Array.prototype.slice.call(e.dataTransfer.files || []);")
replace("      toast('已挂上 ' + imgs.length", "      cloudDirty();\n      toast('已挂上 ' + imgs.length")
replace("  function loadMusicFile(file) {", "  function loadMusicFile(file) {\n    if (!cloud.editable) return Promise.resolve(false);\n    if (file.size > 9 * 1024 * 1024) { toast('音乐请小于9MB，作品总大小限15MB', 4000); return Promise.resolve(false); }")
replace("        musicLoaded = true;\n        resolve(true);", "        musicLoaded = true;\n        cloudDirty();\n        resolve(true);")
replace("  async function importBundle(file) {", "  async function importBundle(file) {\n    if (!cloud.editable && !cloud.applying) throw new Error('访客只能观看');")
replace("    toast('已导入作品：'", "    cloudDirty();\n    toast('已导入作品：'")
replace("    if (Array.isArray(data.photos) && data.photos.length) {", "    if (Array.isArray(data.photos)) {")
replace("    if (data.music && data.music.data) {", "    musicData = null; musicLoaded = false; audioEl.pause(); audioEl.removeAttribute('src');\n    if (data.music && data.music.data) {")
replace("    if (qs.get('open') === '1')", "    initCloud();\n\n    if (qs.get('open') === '1')")
replace("  init();\n})();", (root / 'cloud-workspaces.js').read_text(encoding='utf-8') + "\n  init();\n})();")
p.write_text(s, encoding='utf-8')
