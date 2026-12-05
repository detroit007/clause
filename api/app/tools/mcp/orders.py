from langchain.mcp import MCPAdapter
import sys
from app.core.config import get_settings

settings = get_settings()

SERVER = {
    "mcpServers": {
        "orders": {
            "command": sys.executable,
            "args": ["-m", "mcp_servers.orders_server"],
            "env": {"CLAUSE_DATABASE_URI": settings.database_uri},
        }
    }
}

def orders_mcp() -> MCPAdapter:
    return MCPAdapter(target=SERVER)


if __name__ == "__main__":
    import asyncio
    async def check() -> None:
    #     tools = await orders_mcp().list_tools()
    #     for tool in tools:
    #         print(tool.name)
        async with orders_mcp() as mcp:
            tools = {tool.name: tool for tool in await mcp.list_tools()}
            result = await tools["get_order"].ainvoke(
                input={"order_id": "Scom202611001"})
            print(result)

    asyncio.run(main = check())