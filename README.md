# facebookmcp

MCP server for Finnish-market marketplaces: **Facebook Marketplace** (direct GraphQL API), **Tori.fi**, and **Vinted.fi** (SSR HTML parsing). No browser automation at runtime — session cookies are read straight from Chrome/Edge.

The full documentation lives in [`marketplace-mcp/README.md`](marketplace-mcp/README.md): installation, tool reference, configuration, and tests.

```bash
cd marketplace-mcp
npm install && npm run build && npm test
claude mcp add marketplace -- node /path/to/marketplace-mcp/dist/index.js
```

## License

MIT — see [LICENSE](LICENSE).