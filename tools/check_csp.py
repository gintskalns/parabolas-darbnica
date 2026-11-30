"""Check with python tools/check_csp.py. Add --update after an intentional script edit."""

import argparse
import base64
import hashlib
import sys
from html.parser import HTMLParser
from pathlib import Path


EXPECTED_IDS = ("appearance-script", "workshop-script")
INDEX = Path(__file__).resolve().parents[1] / "index.html"


class ScriptPolicy(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.meta = None
        self.policy = ""
        self.hashes = []
        self.script = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "meta" and (attributes.get("http-equiv") or "").lower() == "content-security-policy":
            if self.meta is not None:
                raise ValueError("Expected exactly one CSP meta element.")
            self.meta = self.get_starttag_text()
            self.policy = attributes.get("content") or ""
        if tag == "script":
            slot = len(self.hashes)
            if slot >= len(EXPECTED_IDS) or attrs != [("id", EXPECTED_IDS[slot])]:
                raise ValueError("Unexpected script element, order or attributes.")
            if self.meta is None:
                raise ValueError("The CSP must precede both scripts.")
            self.script = []

    def handle_startendtag(self, tag, attrs):
        if tag == "script":
            raise ValueError("Expected an inline script with a closing tag.")
        super().handle_startendtag(tag, attrs)

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.script is not None:
            # HTML normalizes CRLF and CR before the browser hashes the UTF-8 text.
            source = "".join(self.script).replace("\r\n", "\n").replace("\r", "\n")
            digest = hashlib.sha256(source.encode("utf-8")).digest()
            self.hashes.append("'sha256-" + base64.b64encode(digest).decode("ascii") + "'")
            self.script = None

    def checked_policy(self):
        if self.script is not None or len(self.hashes) != len(EXPECTED_IDS):
            raise ValueError("Expected both named, complete inline scripts.")
        directives = self.policy.split(";")
        names = [part.lower().split()[0] if part.strip() else "" for part in directives]
        if names.count("script-src") != 1 or "script-src-elem" in names or "script-src-attr" in names:
            raise ValueError("Expected a single script-src directive without overrides.")
        index = names.index("script-src")
        part = directives[index]
        directives[index] = part[:len(part) - len(part.lstrip())] + "script-src " + " ".join(self.hashes)
        return ";".join(directives)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update", action="store_true", help="rewrite only the script-src hashes")
    parser.add_argument("html", nargs="?", type=Path, default=INDEX)
    args = parser.parse_args()
    html = args.html.read_bytes().decode("utf-8")
    page = ScriptPolicy()
    page.feed(html)
    page.close()
    policy = page.checked_policy()
    if page.policy != policy:
        if not args.update:
            raise ValueError("script-src does not match the two script hashes.")
        if html.count(page.meta) != 1 or page.meta.count(page.policy) != 1:
            raise ValueError("Cannot safely locate the literal CSP for update.")
        updated_meta = page.meta.replace(page.policy, policy)
        args.html.write_bytes(html.replace(page.meta, updated_meta).encode("utf-8"))
    print("CSP matches both expected scripts.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        sys.exit(f"CSP check failed: {error}")
