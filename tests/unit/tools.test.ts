import { describe, expect, it, vi } from 'vitest';
import { ToolRegistry } from '../../src/tools';

describe('ToolRegistry registration', () => {
  it('registers the tools supplied through config', () => {
    const registry = new ToolRegistry({
      custom: [{ name: 'weather', description: 'Look up the weather' }],
    });

    expect(registry.get('weather')?.description).toBe('Look up the weather');
    expect(registry.getAll()).toHaveLength(1);
  });

  it('overwrites a name that is registered twice', () => {
    const registry = new ToolRegistry();

    registry.register({ name: 'search', description: 'first' });
    registry.register({ name: 'search', description: 'second' });

    expect(registry.getAll()).toHaveLength(1);
    expect(registry.get('search')?.description).toBe('second');
  });

  it('unregisters a tool', () => {
    const registry = new ToolRegistry({ custom: [{ name: 'search', description: 'x' }] });

    registry.unregister('search');

    expect(registry.get('search')).toBeUndefined();
  });
});

describe('ToolRegistry.getToolDefinitions', () => {
  it('gives a parameterless tool an empty JSON-Schema object rather than undefined', () => {
    const registry = new ToolRegistry({ custom: [{ name: 'ping', description: 'Ping' }] });

    expect(registry.getToolDefinitions()[0].parameters).toEqual({
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    });
  });

  it('wraps a bare property bag into an object schema', () => {
    const registry = new ToolRegistry({
      custom: [{ name: 'echo', description: 'Echo', parameters: { text: { type: 'string' } } }],
    });

    expect(registry.getToolDefinitions()[0].parameters).toEqual({
      type: 'object',
      properties: { text: { type: 'string' } },
      required: [],
      additionalProperties: false,
    });
  });

  it('passes an already-valid object schema through untouched', () => {
    const schema = {
      type: 'object',
      properties: { city: { type: 'string' } },
      required: ['city'],
    };
    const registry = new ToolRegistry({
      custom: [{ name: 'weather', description: 'Weather', parameters: schema }],
    });

    expect(registry.getToolDefinitions()[0].parameters).toEqual(schema);
  });

  it('strips the handler — definitions are what goes over the wire to the model', () => {
    const registry = new ToolRegistry({
      custom: [{ name: 'echo', description: 'Echo', handler: async () => 'hi' }],
    });

    expect(registry.getToolDefinitions()[0]).not.toHaveProperty('handler');
  });
});

describe('ToolRegistry.execute', () => {
  it('calls the handler with the params', async () => {
    const handler = vi.fn(async (params: Record<string, unknown>) => `hi ${params.name}`);
    const registry = new ToolRegistry({ custom: [{ name: 'greet', description: 'G', handler }] });

    await expect(registry.execute('greet', { name: 'Ada' })).resolves.toBe('hi Ada');
    expect(handler).toHaveBeenCalledWith({ name: 'Ada' });
  });

  it('rejects for an unknown tool', async () => {
    await expect(new ToolRegistry().execute('nope', {})).rejects.toThrow('Tool not found: nope');
  });

  it('rejects for a tool that was registered without a handler', async () => {
    const registry = new ToolRegistry({ custom: [{ name: 'stub', description: 'S' }] });

    await expect(registry.execute('stub', {})).rejects.toThrow('Tool stub has no handler');
  });

  it('propagates a handler failure instead of swallowing it', async () => {
    const registry = new ToolRegistry({
      custom: [
        {
          name: 'boom',
          description: 'B',
          handler: async () => {
            throw new Error('upstream 500');
          },
        },
      ],
    });

    await expect(registry.execute('boom', {})).rejects.toThrow('upstream 500');
  });
});

describe('ToolRegistry.dispose', () => {
  it('drops every tool', async () => {
    const registry = new ToolRegistry({ custom: [{ name: 'a', description: 'a' }] });

    await registry.dispose();

    expect(registry.getAll()).toEqual([]);
  });
});

/** Connects `server` to `registry` with these tools: the MCP client lists none until the SDK lands. */
async function connectWithTools(registry: ToolRegistry, server: string, names: string[]) {
  await registry.connectMCP({ name: server, url: 'http://localhost' });
  const clients = (registry as unknown as { mcpClients: Map<string, object> }).mcpClients;
  const proto = Object.getPrototypeOf(clients.get(server)) as { listTools: () => Promise<unknown> };
  vi.spyOn(proto, 'listTools').mockResolvedValueOnce(
    names.map((name) => ({ name, description: name })),
  );
  await registry.connectMCP({ name: server, url: 'http://localhost' });
}

describe('ToolRegistry MCP servers', () => {
  it("registers a server's tools with handlers that call it", async () => {
    const registry = new ToolRegistry();

    await connectWithTools(registry, 'files', ['read_file']);

    await expect(registry.execute('read_file', {})).resolves.toBeNull();
  });

  it("drops only that server's tools when it disconnects", async () => {
    const registry = new ToolRegistry({ custom: [{ name: 'weather', description: 'w' }] });
    await connectWithTools(registry, 'files', ['read_file', 'write_file']);

    await registry.disconnectMCP('files');

    expect(registry.getAll().map((tool) => tool.name)).toEqual(['weather']);
    await expect(registry.execute('read_file', {})).rejects.toThrow('Tool not found: read_file');
  });

  it('ignores a server that was never connected', async () => {
    const registry = new ToolRegistry({ custom: [{ name: 'weather', description: 'w' }] });

    await registry.disconnectMCP('nope');

    expect(registry.getAll()).toHaveLength(1);
  });
});

describe('ToolRegistry.ready', () => {
  const servers = [
    { name: 'a', url: 'http://a' },
    { name: 'b', url: 'http://b' },
  ];

  it('connects the configured servers once, however often it is awaited', async () => {
    const connect = vi.spyOn(ToolRegistry.prototype, 'connectMCP').mockResolvedValue();
    const registry = new ToolRegistry({ mcp: servers });

    await Promise.all([registry.ready(), registry.ready()]);
    await registry.ready();

    expect(connect).toHaveBeenCalledTimes(2);
    connect.mockRestore();
  });

  it('resolves even when a server fails to connect', async () => {
    const connect = vi
      .spyOn(ToolRegistry.prototype, 'connectMCP')
      .mockRejectedValueOnce(new Error('refused'))
      .mockResolvedValueOnce();
    const registry = new ToolRegistry({ mcp: servers });

    await expect(registry.ready()).resolves.toBeUndefined();
    expect(connect).toHaveBeenCalledTimes(2);
    connect.mockRestore();
  });

  it('has nothing to do without servers', async () => {
    await expect(new ToolRegistry().ready()).resolves.toBeUndefined();
  });
});
