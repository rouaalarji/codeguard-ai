"""Faux serveur GitHub partage par les tests (et par le serveur de demonstration)."""
import httpx

VULN = (
    'import subprocess\n\n\ndef run(cmd):\n    subprocess.call(cmd, shell=True)\n\n\n'
    'def calc(x):\n    return eval(x)\n'
)


class FakeGitHub:
    """Faux serveur GitHub (httpx.MockTransport). Chaque test modifie ses attributs."""

    def __init__(self):
        self.requests: list[httpx.Request] = []
        self.force_status: int | None = None
        self.force_headers: dict = {}
        self.scopes = ""
        self.login = "octocat"
        self.private = False
        self.repos = [
            {"full_name": "octocat/hello", "name": "hello", "owner": {"login": "octocat"}, "private": False,
             "fork": False, "archived": False, "description": "Demo", "language": "Python",
             "default_branch": "main", "updated_at": "2026-12-01T10:00:00Z",
             "html_url": "https://github.com/octocat/hello"},
        ]
        self.repos_next = False
        self.tree = {"truncated": False, "tree": []}
        self.files: dict[str, bytes] = {"app.py": VULN.encode()}
        self.pulls = []
        self.pull_detail = {}
        self.pr_files: list[dict] = []
        self.pr_files_next = False

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.force_status:
            return httpx.Response(self.force_status, json={"message": "forced"}, headers=self.force_headers)
        path = request.url.path
        if path == "/user":
            return httpx.Response(200, json={"login": self.login}, headers={"x-oauth-scopes": self.scopes})
        if path == "/user/repos":
            headers = {"link": '<https://api.github.com/user/repos?page=2>; rel="next"'} if self.repos_next else {}
            return httpx.Response(200, json=self.repos, headers=headers)
        if path == "/repos/octocat/hello":
            return httpx.Response(200, json={"private": self.private, "default_branch": "main"})
        if path == "/repos/octocat/hello/git/trees/HEAD":
            return httpx.Response(200, json=self.tree)
        if path.startswith("/repos/octocat/hello/contents/"):
            name = path.removeprefix("/repos/octocat/hello/contents/")
            if name in self.files:
                return httpx.Response(200, content=self.files[name])
            return httpx.Response(404, json={"message": "Not Found"})
        if path == "/repos/octocat/hello/pulls":
            return httpx.Response(200, json=self.pulls)
        if path == "/repos/octocat/hello/pulls/5":
            return httpx.Response(200, json=self.pull_detail)
        if path == "/repos/octocat/hello/pulls/5/files":
            headers = {"link": '<x>; rel="next"'} if self.pr_files_next else {}
            return httpx.Response(200, json=self.pr_files, headers=headers)
        return httpx.Response(404, json={"message": "Not Found"})
