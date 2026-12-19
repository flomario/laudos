"""
Insert Google Drive credentials into the database settings.

Values are read from environment variables — never hardcode real
credentials in this file or commit them to the repository.

Usage:
    GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... \
    GOOGLE_REFRESH_TOKEN=... GOOGLE_FOLDER_ID=... \
    python seed_google_drive.py
"""

import os
import sys

sys.path.insert(0, '.')

from app.db.database import SessionLocal
from app.models import Setting

GOOGLE_CREDENTIALS = {
    "client_id": {
        "value": os.environ.get("GOOGLE_CLIENT_ID", ""),
        "label": "Client ID",
        "description": "Google Cloud Console OAuth client ID",
    },
    "client_secret": {
        "value": os.environ.get("GOOGLE_CLIENT_SECRET", ""),
        "label": "Client Secret",
        "description": "OAuth client secret",
    },
    "refresh_token": {
        "value": os.environ.get("GOOGLE_REFRESH_TOKEN", ""),
        "label": "Refresh Token",
        "description": "OAuth2 refresh token",
    },
    "folder_id": {
        "value": os.environ.get("GOOGLE_FOLDER_ID", ""),
        "label": "Folder ID",
        "description": "Root folder ID in Google Drive",
    },
}


def seed_google_drive_settings():
    """Insert/update Google Drive credentials in the settings table."""
    missing = [k for k, d in GOOGLE_CREDENTIALS.items() if not d["value"]]
    if missing:
        print(f"Missing environment variables for: {', '.join(missing)}")
        print("Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, "
              "GOOGLE_REFRESH_TOKEN and GOOGLE_FOLDER_ID, then retry.")
        return

    db = SessionLocal()
    try:
        print("Inserting Google Drive credentials...")
        for key, data in GOOGLE_CREDENTIALS.items():
            existing = db.query(Setting).filter(
                Setting.group == "google_drive",
                Setting.key == key,
            ).first()
            if existing:
                existing.value = data["value"]
                print(f"  [UPDATE] google_drive.{key}")
            else:
                db.add(Setting(
                    group="google_drive",
                    key=key,
                    value=data["value"],
                    type="string",
                    label=data["label"],
                    description=data["description"],
                    is_secret=True,
                ))
                print(f"  [CREATE] google_drive.{key}")
        db.commit()
        print("Credentials saved successfully.")
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_google_drive_settings()
