from typing import Self
from uuid import uuid4

import aiosqlite

from langchain.agents import create_agent
from langchain.messages import AIMessage, HumanMessage, ToolMessage
# from langgraph.checkpoint.sqlite import SqliteSaver

from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver



from app.core.config import get_settings
from app.llm.models import get_chat_model
from app.middleware.stacks import default_stack
from app.prompts.loader import get_prompt
from app.rag.vectorstore import get_vector_store
from app.schemas.agent import AgentReply, Source, ToolCall
from app.tools.knowledge.handbook import file_search
from app.tools.mcp.orders import orders_mcp

# conn = sqlite3.connect("memory.db", check_same_thread=False)
# checkpointer = AsyncSqliteSaver(conn)


class ClauseAgent:
    def __init__(self, checkpointer: AsyncSqliteSaver, order_tools: list):
        self.checkpointer = checkpointer
        self.settings = get_settings()
        self.store = get_vector_store(settings=self.settings)

        self.agent = create_agent(
            model=get_chat_model(settings=self.settings),
            tools=[
                file_search(store=self.store, top_k=self.settings.top_k),
                *order_tools
            ],
            system_prompt=get_prompt(
                name="support/system", version=self.settings.system_prompt_version
            ),
            middleware=default_stack(self.settings),
            checkpointer=checkpointer,
        )
    @classmethod
    async def create(cls) -> Self:
        conn = await aiosqlite.connect("memory.db")
        async with orders_mcp() as mcp:
            orders_mcp_tools = await mcp.list_tools()
        return cls(checkpointer=AsyncSqliteSaver(conn), order_tools=orders_mcp_tools)

    async def ask(self, question: str, thread_id: str | None = None) -> AgentReply:
        thread_id = thread_id or str(uuid4())  # no id = new conversation
        user_message = HumanMessage(content=question, id=str(uuid4()))

        result = await self.agent.ainvoke(
            {"messages": [user_message]},
            config={"configurable": {"thread_id": thread_id}},
        )
        messages = result["messages"]
        turn_start = next(
            (
                i
                for i in range(len(messages) - 1, -1, -1)
                if messages[i].id == user_message.id
            ),
            next(
                (
                    i
                    for i in range(len(messages) - 1, -1, -1)
                    if isinstance(messages[i], HumanMessage)
                ),
                0,
            ),
        )

        tool_calls: list[ToolCall] = []  # tools the LLM chose to call
        sources: list[Source] = []  # chunks those tools returned
        for message in messages[turn_start:]:
            # 1. The LLM asked for a tool -> record name + args
            if isinstance(message, AIMessage):
                tool_calls.extend(
                    ToolCall(name=call["name"], args=call["args"])
                    for call in message.tool_calls
                )

            # 2. The tool answered -> collect its sources (the artifact)
            if isinstance(message, ToolMessage) and message.name == "search_handbook" and message.artifact:
                sources.extend(message.artifact)

        return AgentReply(
            answer=messages[-1].text,
            thread_id=thread_id,
            tool_calls=tool_calls,
            sources=sources,
        )

    async def close(self):
        await self.checkpointer.conn.close()
        self.store.client.close()