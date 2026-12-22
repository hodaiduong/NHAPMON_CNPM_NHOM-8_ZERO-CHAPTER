"""Check extracted routes and ensure reading.py no longer owns them."""
import ast
from pathlib import Path


def test_expected_routes_registered_once(app):
    actual = [
        (rule.rule, method)
        for rule in app.url_map.iter_rules()
        for method in rule.methods & {"GET", "POST", "PUT", "DELETE"}
    ]
    expected = [
        ("/api/favorites", "GET"),
        ("/api/favorites", "POST"),
        ("/api/favorites/<int:story_id>", "DELETE"),
        ("/api/history", "GET"),
        ("/api/history", "PUT"),
        ("/api/history/<int:story_id>", "DELETE"),
        ("/api/history", "DELETE"),
    ]
    for route in expected:
        assert actual.count(route) == 1, (
            f"{route} registered {actual.count(route)} times"
        )


def test_no_duplicate_method_path_pairs_in_registered_blueprints(app):
    seen, duplicates = set(), []
    for rule in app.url_map.iter_rules():
        for method in rule.methods & {"GET", "POST", "PUT", "DELETE"}:
            item = (method, rule.rule)
            if item in seen:
                duplicates.append(item)
            seen.add(item)
    assert not duplicates, f"Duplicate routes: {duplicates}"


def test_reading_module_has_no_favorites_or_history_route_decorators():
    reading_file = Path(__file__).resolve().parents[1] / "routes" / "reading.py"
    source = reading_file.read_text(encoding="utf-8")
    tree = ast.parse(source)
    forbidden = ("/favorites", "/history")
    found = []

    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for decorator in node.decorator_list:
            call = decorator if isinstance(decorator, ast.Call) else None
            if call and call.args and isinstance(call.args[0], ast.Constant):
                route = call.args[0].value
                if isinstance(route, str) and route.startswith(forbidden):
                    found.append((node.name, route))

    assert not found, (
        "reading.py still declares favorites/history routes: " + repr(found)
    )
