# Importer tous les modeles pour que Base.metadata.create_all() les connaisse.
from app.models.analysis import Analysis  # noqa: F401
from app.models.finding import Finding  # noqa: F401
from app.models.github_connection import GitHubConnection  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.pull_request_review import PullRequestReview  # noqa: F401
