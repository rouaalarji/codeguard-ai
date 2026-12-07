from pydantic import BaseModel, Field

from app.schemas.finding import StaticFinding


class StaticAnalysisRequest(BaseModel):
    code: str = Field(min_length=1)
    language: str = Field(default="python")


class StaticAnalysisResponse(BaseModel):
    language: str
    total_issues: int
    findings: list[StaticFinding]
    tool_errors: list[str] = []  # outils qui ont echoue (pour ne rien cacher)
