from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from flask import Flask, abort, jsonify, send_from_directory
from flask_cors import CORS


BACKEND_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_ROOT.parent
DEFAULT_MODULES_PATH = BACKEND_ROOT / "config" / "modules.json"
DEFAULT_FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"


def create_app(test_config: dict[str, Any] | None = None) -> Flask:
    load_dotenv(BACKEND_ROOT / ".env")

    app = Flask(__name__, static_folder=None)
    app.config.update(
        MODULES_CONFIG_PATH=str(DEFAULT_MODULES_PATH),
        FRONTEND_DIST_PATH=str(_resolve_path(os.getenv("FRONTEND_DIST_PATH"), DEFAULT_FRONTEND_DIST)),
    )

    if test_config:
        app.config.update(test_config)

    _configure_cors(app)
    _register_api_routes(app)
    _register_frontend_routes(app)

    return app


def _configure_cors(app: Flask) -> None:
    app_env = os.getenv("APP_ENV", "production").lower()
    if app_env != "development":
        return

    origins = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]
    CORS(app, resources={r"/api/*": {"origins": origins}})


def _register_api_routes(app: Flask) -> None:
    @app.get("/api/health")
    def health():
        return jsonify({"service": "fdc-work-portal", "status": "ok"})

    @app.get("/api/modules")
    def modules():
        module_path = Path(app.config["MODULES_CONFIG_PATH"])
        return jsonify({"modules": load_enabled_modules(module_path)})


def _register_frontend_routes(app: Flask) -> None:
    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    def frontend(path: str):
        if path.startswith("api/"):
            abort(404)

        frontend_dist = Path(app.config["FRONTEND_DIST_PATH"])
        requested_file = frontend_dist / path

        if path and requested_file.is_file():
            return send_from_directory(frontend_dist, path)

        index_file = frontend_dist / "index.html"
        if index_file.is_file():
            return send_from_directory(frontend_dist, "index.html")

        return (
            jsonify(
                {
                    "message": "Frontend build not found. Run `npm run build` in frontend first.",
                    "status": "missing_frontend_build",
                }
            ),
            404,
        )


def _resolve_path(value: str | None, default: Path) -> Path:
    if not value:
        return default

    path = Path(value)
    if path.is_absolute():
        return path

    return (BACKEND_ROOT / path).resolve()


def load_enabled_modules(config_path: Path) -> list[dict[str, Any]]:
    with config_path.open(encoding="utf-8") as config_file:
        raw_modules = json.load(config_file)

    if not isinstance(raw_modules, list):
        raise ValueError("modules.json must contain a list of module definitions.")

    enabled_modules: list[dict[str, Any]] = []
    for module in raw_modules:
        if not isinstance(module, dict) or not module.get("enabled", False):
            continue

        enabled_modules.append(
            {
                "id": str(module["id"]),
                "label": str(module["label"]),
                "path": str(module["path"]),
                "icon": str(module.get("icon", "layout-dashboard")),
                "description": str(module.get("description", "")),
            }
        )

    return enabled_modules
