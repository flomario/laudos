"""
LAUDSIS - Celery Application
Background task processing
"""

from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "laudsis",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone=settings.TZ,
    enable_utc=True,
    task_track_started=True,
    task_time_limit=3600,  # 1 hour max
    task_soft_time_limit=3540,  # Warning at 59 minutes
    worker_max_tasks_per_child=100,
    # Beat schedule for periodic tasks
    beat_schedule={
        "cleanup-old-files-daily": {
            "task": "app.core.tasks.cleanup_old_files",
            "schedule": 86400.0,  # Every 24 hours (in seconds)
        },
    },
)

# Auto-discover tasks
celery_app.autodiscover_tasks(["app.core", "app.services"])

# Import tasks to ensure they are registered
from app.core import tasks  # noqa: F401, E402

