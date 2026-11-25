"""把本地 git 已跟踪的文件推送到 GitHub（通过 REST API，绕开本机 git 网络问题）"""
import base64
import json
import subprocess
import sys
import time
import urllib.request
import urllib.error

OWNER = "iwht5589-web"
REPO = "product-manager-app"
API = "https://api.github.com"
# package-lock.json 太大且可再生成，不上传
SKIP = {"app/package-lock.json"}

# 从 git 凭据管理器取 token
p = subprocess.run(
    ["git", "credential", "fill"],
    input="protocol=https\nhost=github.com\n\n",
    capture_output=True, text=True,
)
token = ""
for line in p.stdout.splitlines():
    if line.startswith("password="):
        token = line[len("password="):]
if not token:
    sys.exit("拿不到 token")


def req(method, path, payload=None, retries=3):
    url = API + path
    data = json.dumps(payload).encode() if payload is not None else None
    for i in range(retries):
        try:
            r = urllib.request.Request(url, data=data, method=method)
            r.add_header("Authorization", f"Bearer {token}")
            r.add_header("Accept", "application/vnd.github+json")
            r.add_header("User-Agent", "kimi-uploader")
            with urllib.request.urlopen(r, timeout=30) as resp:
                body = resp.read().decode()
                return json.loads(body) if body else {}
        except urllib.error.HTTPError as e:
            print(f"HTTP {e.code} {method} {path}: {e.read().decode()[:200]}")
            sys.exit(1)
        except Exception as e:
            print(f"retry {i + 1}/{retries} {method} {path}: {e}")
            time.sleep(2)
    sys.exit(f"失败: {method} {path}")


out = subprocess.run(["git", "-c", "core.quotepath=false", "ls-files"], capture_output=True).stdout.decode("utf-8")
files = [f for f in out.splitlines() if f and f not in SKIP]
print(f"待上传 {len(files)} 个文件")

# 仓库已有初始提交（.gitignore），直接取其作为父提交
ref = req("GET", f"/repos/{OWNER}/{REPO}/git/refs/heads/main")
parent_sha = ref["object"]["sha"]
print("父提交:", parent_sha)

# 逐个创建 blob
tree_items = []
for i, path in enumerate(files, 1):
    raw = open(path, "rb").read()
    blob = req("POST", f"/repos/{OWNER}/{REPO}/git/blobs", {"content": base64.b64encode(raw).decode(), "encoding": "base64"})
    tree_items.append({"path": path.replace("\\", "/"), "mode": "100644", "type": "blob", "sha": blob["sha"]})
    if i % 20 == 0 or i == len(files):
        print(f"blob {i}/{len(files)}")

tree = req("POST", f"/repos/{OWNER}/{REPO}/git/trees", {"tree": tree_items})
message = sys.argv[1] if len(sys.argv) > 1 else "同步更新"
commit = req("POST", f"/repos/{OWNER}/{REPO}/git/commits", {
    "message": message,
    "tree": tree["sha"],
    "parents": [parent_sha],
})
req("PATCH", f"/repos/{OWNER}/{REPO}/git/refs/heads/main", {"sha": commit["sha"]})
print("OK 已推送到 main:", commit["sha"])
