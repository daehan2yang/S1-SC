from __future__ import annotations


def test_health_endpoint(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {"service": "fdc-work-portal", "status": "ok"}


def test_modules_endpoint_returns_enabled_modules_only(client):
    response = client.get("/api/modules")

    assert response.status_code == 200
    payload = response.get_json()

    assert payload == {
        "modules": [
            {
                "id": "fdc",
                "label": "FDC",
                "path": "/fdc",
                "icon": "gauge",
                "description": "Active FDC module",
            }
        ]
    }
