"""
LAUDSIS - Celery Tasks
Background tasks for file processing, DICOM, cleanup, etc
"""

import os
import shutil
from datetime import datetime, timedelta
from pathlib import Path
from celery import shared_task
from app.core.config import settings


@shared_task(bind=True, max_retries=3)
def process_dicom_file(self, file_path: str, laudo_id: int):
    """
    Process a DICOM file:
    1. Extract metadata
    2. Generate preview image
    3. Generate thumbnail
    """
    from app.services.dicom import DicomProcessor
    
    try:
        processor = DicomProcessor()
        result = processor.process(file_path, laudo_id)
        return result
    except Exception as exc:
        self.retry(exc=exc, countdown=60)


@shared_task(bind=True, max_retries=3)
def generate_pdf_laudo(self, laudo_id: int):
    """
    Generate PDF for a laudo.
    """
    from app.services.pdf import generate_laudo_pdf
    
    try:
        pdf_path = generate_laudo_pdf(laudo_id)
        return {"success": True, "pdf_path": pdf_path}
    except Exception as exc:
        self.retry(exc=exc, countdown=30)


@shared_task
def cleanup_old_files():
    """
    Cleanup temporary files older than 7 days.
    Runs daily via Celery Beat.
    """
    base_path = Path(settings.STORAGE_LOCAL_PATH)
    temp_path = base_path / "temp"
    
    if not temp_path.exists():
        return {"cleaned": 0}
    
    threshold = datetime.now() - timedelta(days=7)
    cleaned = 0
    
    for file in temp_path.iterdir():
        if file.is_file():
            mtime = datetime.fromtimestamp(file.stat().st_mtime)
            if mtime < threshold:
                file.unlink()
                cleaned += 1
    
    return {"cleaned": cleaned}


@shared_task
def send_notification_email(to: str, subject: str, body: str):
    """
    Send email notification.
    """
    from app.services.email import send_email
    
    try:
        send_email(to, subject, body)
        return {"success": True}
    except Exception as e:
        return {"success": False, "error": str(e)}
