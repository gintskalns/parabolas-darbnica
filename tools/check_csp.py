"""Check with python tools/check_csp.py. Add --update after an intentional script edit."""

import argparse
import base64
import hashlib
import sys
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    "index.html": ("appearance-script", "workshop-script"),
    "matricu-darbnica/index.html": ("matrix-script",),
}


def allowed_directives(path):
    rules = {
        "default-src": "'none'", "style-src": "'unsafe-inline'",
        "connect-src": "'none'", "form-action": "'none'", "base-uri": "'none'",
    }
    if path == "index.html":
        rules.update({"connect-src": "https://gateway.umami.is/api/send", "img-src": "data:"})
        for name in ("font-src", "frame-src", "worker-src", "object-src"):
            rules[name] = "'none'"
    return rules


class ScriptPolicy(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=False)
        self.path = path
        self.ids = PAGES[path]
        self.in_head = False
        self.meta = None
        self.policy = ""
        self.hashes = []
        self.script = None

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.in_head = True
        attributes = dict(attrs)
        if tag == "meta" and (attributes.get("http-equiv") or "").lower() == "content-security-policy":
            if not self.in_head or len(attrs) != 2 or set(attributes) != {"http-equiv", "content"}:
                raise ValueError("Expected an active CSP in the document head.")
            if self.meta is not None:
                raise ValueError("Expected exactly one CSP meta element.")
            self.meta = self.get_starttag_text()
            self.policy = attributes.get("content") or ""
        if tag == "script":
            slot = len(self.hashes)
            if slot >= len(self.ids) or attrs != [("id", self.ids[slot])]:
                raise ValueError("Unexpected script element, order or attributes.")
            if self.meta is None:
                raise ValueError("The CSP must precede all scripts.")
            self.script = []

    def handle_startendtag(self, tag, attrs):
        if tag == "script":
            raise ValueError("Expected an inline script with a closing tag.")
        super().handle_startendtag(tag, attrs)

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == "script" and self.script is not None:
            # HTML normalizes CRLF and CR before the browser hashes the UTF-8 text.
            source = "".join(self.script).replace("\r\n", "\n").replace("\r", "\n")
            digest = hashlib.sha256(source.encode("utf-8")).digest()
            self.hashes.append("'sha256-" + base64.b64encode(digest).decode("ascii") + "'")
            self.script = None

    def checked_policy(self):
        if self.script is not None or len(self.hashes) != len(self.ids):
            raise ValueError("Expected the named, complete inline scripts.")
        directives = self.policy.split(";")
        names = [part.lower().split()[0] if part.strip() else "" for part in directives]
        if names.count("script-src") != 1 or "script-src-elem" in names or "script-src-attr" in names:
            raise ValueError("Expected a single script-src directive without overrides.")
        rules = {}
        for directive in directives:
            tokens = directive.split()
            if len(tokens) < 2 or tokens[0] in rules:
                raise ValueError("Empty or duplicate CSP directive.")
            rules[tokens[0]] = " ".join(tokens[1:])
        del rules["script-src"]
        if rules != allowed_directives(self.path):
            raise ValueError("CSP directives differ from the workshop permissions.")
        index = names.index("script-src")
        part = directives[index]
        directives[index] = part[:len(part) - len(part.lstrip())] + "script-src " + " ".join(self.hashes)
        return ";".join(directives)


def check(file, path, update):
    html = file.read_bytes().decode("utf-8")
    page = ScriptPolicy(path)
    page.feed(html)
    page.close()
    policy = page.checked_policy()
    if page.policy != policy:
        if not update:
            raise ValueError("script-src does not match the expected script hashes.")
        if html.count(page.meta) != 1 or page.meta.count(page.policy) != 1:
            raise ValueError("Cannot safely locate the literal CSP for update.")
        updated_meta = page.meta.replace(page.policy, policy)
        file.write_bytes(html.replace(page.meta, updated_meta).encode("utf-8"))
    print(f"{path}: CSP verified.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update", action="store_true", help="rewrite only script hashes")
    parser.add_argument("html", nargs="?", type=Path)
    args = parser.parse_args()
    pages = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*.html")}
    if pages != set(PAGES):
        raise ValueError(f"Workshop list differs from HTML files: {sorted(pages ^ set(PAGES))}")
    if args.html:
        file = args.html.resolve()
        if file.is_relative_to(ROOT):
            workshop = file.relative_to(ROOT).as_posix()
            if workshop not in PAGES:
                raise ValueError(f"Unknown workshop: {workshop}")
        else:
            # Release checks pass a downloaded copy of the main page as a positional argument.
            workshop = "index.html"
        check(file, workshop, args.update)
    else:
        for path in sorted(pages):
            check(ROOT / path, path, args.update)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        sys.exit(f"CSP check failed: {error}")
