from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app import create_app


@pytest.fixture()
def client(tmp_path):
    modules_config = tmp_path / "modules.json"
    modules_config.write_text(
        """[
          {
            "id": "fdc",
            "label": "FDC",
            "path": "/fdc",
            "icon": "gauge",
            "enabled": true,
            "description": "Active FDC module"
          },
          {
            "id": "hidden",
            "label": "Hidden",
            "path": "/hidden",
            "icon": "eye-off",
            "enabled": false,
            "description": "Disabled module"
          }
        ]""",
        encoding="utf-8",
    )
    app = create_app({"TESTING": True, "MODULES_CONFIG_PATH": str(modules_config)})
    return app.test_client()
