"""Offline checks for practice.yml. Use /usr/bin/python3 -I -B tools/test_workflows.py -v.

The publisher relies on exact job/step names, including three identical upload
labels. Review changes to this contract alongside the workflow before merging.
"""
from copy import deepcopy
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest

import yaml


ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = Path(".github/workflows/practice.yml")


class WorkflowLoader(yaml.BaseLoader):
    """Keep 'on' and booleans as text. Do not silently overwrite duplicate keys."""

    def construct_mapping(self, node, deep=False):
        result = super().construct_mapping(node, deep)
        if len(result) != len(node.value):
            raise ValueError("practice.yml: duplicate mapping key")
        return result

    def compose_node(self, parent, index):
        event = self.peek_event()
        if event.anchor is not None or event.tag is not None:
            raise ValueError("practice.yml: anchors, aliases and explicit tags are not allowed")
        return super().compose_node(parent, index)


def read_workflow(root):
    github = root / ".github"
    folder = github / "workflows"
    actions = github / "actions"
    file = root / WORKFLOW
    if actions.exists() or actions.is_symlink():
        raise ValueError(".github/actions: unexpected local actions")
    if (github.is_symlink() or folder.is_symlink() or file.is_symlink()
            or not file.is_file() or set(folder.iterdir()) != {file}):
        raise ValueError(".github/workflows: expected only a regular practice.yml")
    try:
        return yaml.load(file.read_text(encoding="utf-8"), Loader=WorkflowLoader)
    except (yaml.YAMLError, UnicodeError, TypeError, RecursionError):
        raise ValueError("practice.yml: invalid YAML or multiple documents") from None


CHECKOUT = {
    "name": "Run actions/checkout@v4",
    "uses": "actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "with": {"persist-credentials": "false"},
}
POLICY = {"name": "Validate workflow policy",
          "run": "/usr/bin/python3 -I -B tools/test_workflows.py -v"}
NODE = {
    "name": "Run actions/setup-node@v4",
    "uses": "actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "with": {"node-version": "20"},
}
CACHE = {
    "name": "Cache the Chromium headless shell",
    "uses": "actions/cache@0057852bfaa89a56745cba8c7296529d2fc39830",
    "with": {"path": "~/.cache/ms-playwright",
             "key": "${{ runner.os }}-${{ runner.arch }}-chromium-shell-${{ env.PLAYWRIGHT_VERSION }}"},
}
INSTALL = {
    "name": "Install Playwright and Chromium",
    "run": ('npm install --prefix "$RUNNER_TEMP/label-check" --no-save --ignore-scripts '
            '--no-audit --no-fund "playwright@$PLAYWRIGHT_VERSION"\n'
            '"$RUNNER_TEMP/label-check/node_modules/.bin/playwright" install '
            '--with-deps --only-shell chromium\n'),
}
TEMP = "${{ runner.temp }}/"
BROWSER = {"NODE_PATH": TEMP + "label-check/node_modules"}
CAPTURES = {
    "WEEK_SCREENSHOT": "training-week-375.png",
    "PACE_GRAPH_CAPTURES": "pace-graph",
    "TILE_PRACTICE_SCREENSHOT": "tile-practice-375.png",
    "TRIP_PRACTICE_SCREENSHOT": "trip-practice-375.png",
    "PRINTER_PRACTICE_SCREENSHOT": "printer-practice-375.png",
    "PRINTER_SCREENSHOT": "printers-375.png",
    "RATIONAL_LIFE_SCREENSHOT": "rational-life-375.png",
}


def upload(name, path, *, always=False):
    step = {"name": "Run actions/upload-artifact@v4",
            "uses": "actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02",
            "with": {"name": name, "path": path, "if-no-files-found": "error"}}
    if always:
        step.update({"name": "Save workshop screenshots", "if": "always()"})
    return step


def browser_test(name, primary, captures=None):
    # Bind the D2 label to its primary script. Additional explicit test paths
    # can evolve without duplicating every lesson's test list in this policy.
    def valid_command(command):
        if not isinstance(command, str) or not re.fullmatch(
                r"node --test(?: tools/check_[a-z0-9_]+\.cjs)+", command):
            return False
        paths = command.split()[2:]
        return (paths[0] == f"tools/check_{primary}.cjs" and len(set(paths)) == len(paths)
                and all((ROOT / p).is_file() and not (ROOT / p).is_symlink() for p in paths))

    env = {**BROWSER, **{k: TEMP + v for k, v in (captures or {}).items()}}
    return {"name": name, "env": env, "run": valid_command}


PRACTICE = [
    CHECKOUT, POLICY, NODE,
    {"name": "Check that index.html matches its sources", "run": "node tools/build_workshop.cjs --check"},
    {"name": "Check CSP for both workshops", "run": "python3 tools/check_csp.py"},
    {"run": "node --test"},
    CACHE, INSTALL,
    browser_test("Check lesson storage, step grading and privacy in Chromium", "learning_evidence"),
    browser_test("Check adaptive practice in Chromium", "adaptive_practice"),
    {"name": "Check graph labels in Chromium", "env": {**BROWSER, "DZ_CAPTURES": TEMP + "workshop-screens"},
     "run": "node tools/check_labels.cjs"},
    upload("workshop-screens", TEMP + "workshop-screens/*.png", always=True),
    browser_test("Check cart square-root explanations in Chromium", "cart_radicals"),
    browser_test("Check mobile coefficient controls with the graph", "mobile_explorer"),
    browser_test("Check the hyperbola determinant lesson", "hyperbola_determinant"),
    browser_test("Check hyperbola and line intersections in both modes", "intersections"),
    browser_test("Check shifted hyperbola practice in Chromium", "hyperbola_shift"),
    browser_test("Check both hyperbola sketch layouts in Chromium", "hyperbola_sketch"),
    browser_test("Check student-entered equations in Chromium", "student_equation"),
    browser_test("Check rational-function life examples in Chromium", "rational_life", CAPTURES),
    upload("training-week-phone", TEMP + CAPTURES["WEEK_SCREENSHOT"]),
    upload("pace-graphs", TEMP + CAPTURES["PACE_GRAPH_CAPTURES"] + "/*.png"),
    upload("rational-life-phone", "".join(TEMP + CAPTURES[k] + "\n" for k in (
        "RATIONAL_LIFE_SCREENSHOT", "PRINTER_SCREENSHOT", "PRINTER_PRACTICE_SCREENSHOT",
        "TILE_PRACTICE_SCREENSHOT", "TRIP_PRACTICE_SCREENSHOT"))),
    browser_test("Measure graph units in Chromium", "equal_scale"),
    browser_test("Check worked examples and hyperbola quadrant practice in Chromium", "practice_references"),
]
BREAD = [CHECKOUT, NODE, CACHE, INSTALL,
         {"name": "Run every bread check", "env": BROWSER, "run": "node tools/run_bread_checks.cjs"}]
EXPECTED = {
    "name": "Practice checks",
    "on": {"pull_request": "", "push": {"branches": ["main"]}},
    "permissions": {"contents": "read"},
    "concurrency": {
        "group": "practice-${{ github.event_name }}-${{ github.event.pull_request.number || github.run_id }}",
        "cancel-in-progress": "${{ github.event_name == 'pull_request' }}",
    },
    "env": {"PLAYWRIGHT_VERSION": "1.62.1"},
    "jobs": {name: {"runs-on": "ubuntu-latest", "steps": steps}
             for name, steps in (("practice", PRACTICE), ("bread", BREAD))},
}


def validate(actual, expected=EXPECTED, path="practice.yml"):
    """Report only trusted paths, never values supplied in the PR."""
    if callable(expected):
        if not expected(actual):
            raise ValueError(f"{path}: unexpected browser command or test path")
    elif type(actual) is not type(expected):
        raise ValueError(f"{path}: wrong type")
    elif isinstance(expected, dict):
        if actual.keys() != expected.keys():
            raise ValueError(f"{path}: missing or unexpected fields")
        for key, value in expected.items():
            validate(actual[key], value, f"{path}.{key}")
    elif isinstance(expected, list):
        if len(actual) != len(expected):
            raise ValueError(f"{path}: wrong item count")
        for index, item in enumerate(expected):
            validate(actual[index], item, f"{path}[{index}]")
    elif actual != expected:
        raise ValueError(f"{path}: unexpected value")


class WorkflowTests(unittest.TestCase):
    def test_source_workflow(self):
        validate(read_workflow(ROOT))

    def test_workflow_inventory_and_yaml(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            file = root / WORKFLOW
            file.parent.mkdir(parents=True)
            with self.assertRaises(ValueError):
                read_workflow(root)
            for data in ("on: push\non: pull_request", "a: &x [1]\nb: *x", "a: !!str 1", "a: 1\n---\nb: 2"):
                file.write_text(data, encoding="utf-8")
                with self.subTest(data=data), self.assertRaises(ValueError):
                    read_workflow(root)
            file.write_bytes((ROOT / WORKFLOW).read_bytes())
            extra = file.with_name("extra.yml")
            extra.touch()
            with self.assertRaises(ValueError):
                read_workflow(root)
            extra.unlink()
            local = root / ".github/actions"
            local.mkdir()
            with self.assertRaises(ValueError):
                read_workflow(root)
            local.rmdir()
            tools = root / "tools"
            tools.mkdir()
            (tools / "check_bread_new.cjs").write_text("console.log('ok');\n", encoding="utf-8")
            validate(read_workflow(root))
            target = root / "elsewhere.yml"
            file.rename(target)
            file.symlink_to(target)
            with self.assertRaises(ValueError):
                read_workflow(root)

    def test_reject_unsafe_changes(self):
        original = read_workflow(ROOT)
        for label, change in (
            ("privileged trigger", lambda w: w["on"].update(pull_request_target={})),
            ("paths filter", lambda w: w["on"].update(pull_request={"paths": ["src/**"]})),
            ("wrong push", lambda w: w["on"]["push"].update(branches=["dev"])),
            ("write", lambda w: w["permissions"].update(contents="write")),
            ("cancel pushes", lambda w: w["concurrency"].update({"cancel-in-progress": "true"})),
            ("skip job", lambda w: w["jobs"]["practice"].update({"if": "false"})),
            ("job permissions", lambda w: w["jobs"]["bread"].update(permissions="write-all")),
            ("deployment", lambda w: w["jobs"]["bread"].update(environment="github-pages")),
            ("secret", lambda w: w["env"].update(TOKEN="${{ secrets.TEST }}")),
        ):
            with self.subTest(change=label):
                candidate = deepcopy(original)
                change(candidate)
                with self.assertRaises(ValueError):
                    validate(candidate)

    def test_reject_step_changes(self):
        original = read_workflow(ROOT)
        steps = original["jobs"]["practice"]["steps"]
        last_upload = max(i for i, step in enumerate(steps)
                          if step.get("name") == "Run actions/upload-artifact@v4")
        for job, index, fields in (
            ("practice", 0, {"uses": "actions/checkout@v4"}),
            ("bread", 0, {"uses": "actions/checkout@" + "a" * 40}),
            ("practice", 0, {"with": {"persist-credentials": "false", "ref": "main"}}),
            ("bread", 0, {"with": {"persist-credentials": "true"}}),
            ("practice", 1, {"run": "true"}),
            ("practice", 4, {"if": "false"}),
            ("practice", 4, {"continue-on-error": "true"}),
            ("practice", 5, {"run": "node --test && true"}),
            ("practice", 8, {"run": "node --test tools/check_learning_evidence.cjs; true"}),
            ("practice", 8, {"run": "node --test tools/check_adaptive_practice.cjs"}),
            ("practice", 11, {"if": "success()"}),
            ("practice", last_upload, None),
            ("bread", -1, {"run": "node tools/check_bread_game.cjs"}),
        ):
            with self.subTest(job=job, index=index, change=fields):
                candidate = deepcopy(original)
                steps = candidate["jobs"][job]["steps"]
                if fields is None:
                    steps.pop(index)
                else:
                    steps[index].update(fields)
                with self.assertRaises(ValueError):
                    validate(candidate)


if __name__ == "__main__":
    unittest.main()
