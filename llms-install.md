# Installing Doubao Image MCP (for AI agents such as Cline)

This is a hosted remote MCP server (Streamable HTTP). Nothing to build or run locally.

1. Add this server to the MCP settings:

```json
{
  "mcpServers": {
    "doubao-image": {
      "type": "streamableHttp",
      "url": "https://tu.xfeixie.com/mcp"
    }
  }
}
```

2. No API key is needed for the first 3 images. To continue afterwards, the user signs up at https://tu.xfeixie.com/app (3 more free), copies the key, and you add `"headers": { "Authorization": "Bearer tu_..." }` to the entry above.

3. Test it: call `generate_image` with `{"prompt": "a corgi astronaut floating above the moon, watercolor"}`. It takes 20–60 seconds and returns a permanent image URL plus a small preview.

If the client cannot use remote MCP servers, call the HTTP API directly: `POST https://tu.xfeixie.com/api/v1/images` with JSON `{"prompt": "..."}`.
