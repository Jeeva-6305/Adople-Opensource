"""FastAPI routes for Scrapling Studio."""

import uuid
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from fastapi.responses import PlainTextResponse

from app.models import db
from app.schemas.api import CrawlRequest, ScrapeRequest, SettingsUpdate
from app.security.ssrf import SSRFError, validate_url_ssrf
from app.services import scraper_service

router = APIRouter()


@router.get("/health")
def health_check():
    return {"status": "ok", "service": "scrapling-studio"}


@router.post("/api/scrape")
def start_scrape(req: ScrapeRequest, background_tasks: BackgroundTasks):
    try:
        validate_url_ssrf(req.url)
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    job_id = str(uuid.uuid4())
    db.create_job(job_id, "scrape", req.url, req.method, req.model_dump())
    background_tasks.add_task(scraper_service.run_scrape_job, job_id, req)
    return {"job_id": job_id, "status": "running"}


@router.post("/api/crawl")
def start_crawl(req: CrawlRequest, background_tasks: BackgroundTasks):
    try:
        validate_url_ssrf(req.start_url)
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    job_id = str(uuid.uuid4())
    db.create_job(job_id, "crawl", req.start_url, "spider", req.model_dump())
    background_tasks.add_task(scraper_service.run_crawl_job, job_id, req)
    return {"job_id": job_id, "status": "running"}


@router.get("/api/jobs")
def get_jobs(limit: int = Query(default=100, ge=1, le=500)):
    return {"jobs": db.list_jobs(limit=limit)}


@router.get("/api/jobs/{job_id}")
def get_job_detail(job_id: str):
    job = db.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str):
    job = db.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    cancelled = scraper_service.request_cancel(job_id)
    return {"job_id": job_id, "cancelled": cancelled}


@router.get("/api/export/{job_id}")
def export_job(job_id: str, format: str = Query(default="json")):
    job = db.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    try:
        content, media_type = scraper_service.export_records(job.get("results", []), format)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return PlainTextResponse(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="scrapling-{job_id[:8]}.{format}"'},
    )


@router.get("/api/settings")
def get_settings():
    return db.get_settings()


@router.put("/api/settings")
def update_settings(payload: SettingsUpdate):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    return db.update_settings(updates)
