# Fast API- WEB Framework - to deploy product - Web APIs -- web API + AI --> AI APIs/RAG APIs/ Clause APIs
# Fast API- combination/Raper of Two Libraries - Pydantic ( handle data part) + Starlette (Handle Web Parts)
# FastAPI Web Server - UVICorn - Async Web server
# HTTP method -- request <--> response
# GET # POST # UPDATE    # DELETE

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app.schemas.agent import AgentReply, AskRequest
from app.services.agent import ClauseAgent


@asynccontextmanager
async def lifespan(
    app: FastAPI,
) -> AsyncGenerator[None]:  # Lifespan = how to start & end server
    app.state.agent = await ClauseAgent.create()
    try:
        yield  # Generator Function # Hold Process
    finally:
        await app.state.agent.close()


app = FastAPI(title="Clause APIs", lifespan=lifespan)


# endpoint
@app.get(path="/")  # URL Path
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(path="/ask", response_model=AgentReply)
async def ask_query(body: AskRequest, req: Request) -> AgentReply:
    return await req.app.state.agent.ask(body.question, body.thread_id)


# streaming
# API-- Deploy on WEB
#

# uv run fastapi dev app/main.py
# delete package from clause -> D:\clause>
# install this package in web folder
# npx create-next-app@latest .
# launch ollama claude
# give prompt "integrate the fastapi ask_query enpoint using next js with simple AI User Interface"
