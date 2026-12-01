// 带上用户 Key 的接入片段（纯字符串，不含界面）
export function snippets(key: string): { label: string; text: string }[] {
  const base = location.origin;
  return [
    { label: 'Claude Code', text: `claude mcp add --transport http doubao-image ${base}/mcp --header "Authorization: Bearer ${key}"` },
    { label: 'Cursor / Claude Desktop / VS Code', text: JSON.stringify({ mcpServers: { 'doubao-image': { url: `${base}/mcp`, headers: { Authorization: `Bearer ${key}` } } } }, null, 2) },
    { label: 'Codex', text: `[mcp_servers.doubao-image]\nurl = "${base}/mcp?key=${key}"` },
    { label: 'curl', text: `curl -s ${base}/api/v1/images -H 'Content-Type: application/json' -H 'Authorization: Bearer ${key}' -d '{"prompt":"一只橘猫坐在月球上","aspect_ratio":"1:1"}'` },
    { label: 'Skill', text: `export DOUBAO_IMAGE_KEY=${key}\nmkdir -p ~/.claude/skills/doubao-image && curl -s ${base}/skill.md -o ~/.claude/skills/doubao-image/SKILL.md` },
  ];
}

export function yuan(fen: number): string {
  return (fen / 100).toFixed(2);
}
