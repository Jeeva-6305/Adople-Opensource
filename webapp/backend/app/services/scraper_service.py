"""Service layer wrapping Scrapling's Fetcher, StealthyFetcher, and Spider."""

import csv
import io
import json
import threading
import xml.etree.ElementTree as ET
from typing import Any, Dict, List
from urllib.parse import urljoin, urlparse

from scrapling.fetchers import Fetcher, StealthyFetcher
from scrapling.spiders import Response, Spider

from app.models import db
from app.schemas.api import CrawlRequest, ScrapeRequest
from app.security.ssrf import SSRFError, validate_url_ssrf

_CANCEL_EVENTS: Dict[str, threading.Event] = {}


def is_cancelled(job_id: str) -> bool:
    ev = _CANCEL_EVENTS.get(job_id)
    return bool(ev and ev.is_set())


def request_cancel(job_id: str) -> bool:
    ev = _CANCEL_EVENTS.get(job_id)
    if ev:
        ev.set()
    return db.cancel_job(job_id)


def run_scrape_job(job_id: str, req: ScrapeRequest) -> None:
    """Execute a single-page scrape using Scrapling Fetcher or StealthyFetcher."""
    cancel_ev = threading.Event()
    _CANCEL_EVENTS[job_id] = cancel_ev
    try:
        validate_url_ssrf(req.url)
        if cancel_ev.is_set():
            return

        if req.method == "stealthy":
            page = StealthyFetcher.fetch(req.url, headless=req.headless, timeout=req.timeout * 1000)
        else:
            page = Fetcher.get(req.url, timeout=req.timeout)

        # Revalidate final URL after any redirects
        if getattr(page, "url", None):
            validate_url_ssrf(str(page.url))

        if cancel_ev.is_set():
            return

        records: List[Dict[str, Any]] = []
        title = page.css("title::text").get() or ""

        if req.custom_fields:
            row: Dict[str, Any] = {"url": str(getattr(page, "url", req.url)), "title": title.strip()}
            for field_name, selector in req.custom_fields.items():
                values = page.css(selector).getall()
                row[field_name] = values[0] if len(values) == 1 else values
            records.append(row)
        elif req.css_selector:
            matches = page.css(req.css_selector).getall()
            for m in matches:
                records.append({"url": str(getattr(page, "url", req.url)), "title": title.strip(), "extracted": m})
        elif req.xpath_selector:
            matches = page.xpath(req.xpath_selector).getall()
            for m in matches:
                records.append({"url": str(getattr(page, "url", req.url)), "title": title.strip(), "extracted": m})
        else:
            text_items = [t.strip() for t in page.css("p::text, h1::text, h2::text").getall() if t and t.strip()]
            records.append(
                {
                    "url": str(getattr(page, "url", req.url)),
                    "title": title.strip(),
                    "status": getattr(page, "status", 200),
                    "extracted": " ".join(text_items[:20]),
                    "links_count": len(page.css("a::attr(href)").getall()),
                }
            )

        if not cancel_ev.is_set():
            page_html = str(getattr(page, "html_content", "") or "")
            db.update_job_success(job_id, records, page_html)
    except SSRFError as exc:
        db.update_job_failed(job_id, f"SSRF blocked: {exc}")
    except Exception as exc:
        db.update_job_failed(job_id, str(exc))
    finally:
        _CANCEL_EVENTS.pop(job_id, None)


def run_crawl_job(job_id: str, req: CrawlRequest) -> None:
    """Execute a multi-page crawl using Scrapling's Spider."""
    cancel_ev = threading.Event()
    _CANCEL_EVENTS[job_id] = cancel_ev
    try:
        validate_url_ssrf(req.start_url)
        start_domain = urlparse(req.start_url).netloc
        allowed = set(req.allowed_domains) if req.allowed_domains else {start_domain}
        collected: List[Dict[str, Any]] = []
        visited = set()

        class StudioSpider(Spider):
            name = f"studio_{job_id[:8]}"
            start_urls = [req.start_url]
            concurrent_requests = req.concurrency

            async def parse(self, response: Response):
                if cancel_ev.is_set() or len(collected) >= req.max_pages:
                    return

                current_url = str(getattr(response, "url", req.start_url))
                try:
                    validate_url_ssrf(current_url)
                except SSRFError:
                    return

                if current_url in visited:
                    return
                visited.add(current_url)

                title = response.css("title::text").get() or ""
                snippet = " ".join(t.strip() for t in response.css("p::text, h1::text").getall() if t and t.strip())[:300]
                item = {
                    "url": current_url,
                    "title": title.strip(),
                    "extracted": snippet,
                    "status": getattr(response, "status", 200),
                }
                collected.append(item)
                yield item

                if len(collected) < req.max_pages:
                    for href in response.css("a::attr(href)").getall():
                        if len(collected) >= req.max_pages or cancel_ev.is_set():
                            break
                        next_url = urljoin(current_url, href)
                        parsed = urlparse(next_url)
                        if parsed.scheme in ("http", "https") and parsed.netloc in allowed and next_url not in visited:
                            yield response.follow(next_url, callback=self.parse)

        StudioSpider().start()
        if not cancel_ev.is_set():
            db.update_job_success(job_id, collected[: req.max_pages])
    except SSRFError as exc:
        db.update_job_failed(job_id, f"SSRF blocked: {exc}")
    except Exception as exc:
        db.update_job_failed(job_id, str(exc))
    finally:
        _CANCEL_EVENTS.pop(job_id, None)


def export_records(results: List[Dict[str, Any]], fmt: str) -> tuple[str, str]:
    """Serialize job results into the requested format and return (content, media_type)."""
    fmt = fmt.lower()
    if fmt == "json":
        return json.dumps(results, indent=2), "application/json"
    if fmt == "jsonl":
        return "\n".join(json.dumps(r) for r in results), "application/x-ndjson"
    if fmt == "csv":
        if not results:
            return "", "text/csv"
        output = io.StringIO()
        keys = list({k for r in results for k in r.keys()})
        writer = csv.DictWriter(output, fieldnames=keys)
        writer.writeheader()
        for r in results:
            writer.writerow({k: json.dumps(v) if isinstance(v, (list, dict)) else v for k, v in r.items()})
        return output.getvalue(), "text/csv"
    if fmt == "xml":
        root = ET.Element("records")
        for r in results:
            rec = ET.SubElement(root, "record")
            for k, v in r.items():
                child = ET.SubElement(rec, str(k))
                child.text = json.dumps(v) if isinstance(v, (list, dict)) else str(v)
        return ET.tostring(root, encoding="unicode"), "application/xml"
    if fmt == "markdown":
        lines = ["# Scrapling Studio Export\n"]
        for idx, r in enumerate(results, 1):
            lines.append(f"## Record {idx}")
            for k, v in r.items():
                lines.append(f"- **{k}**: {v}")
            lines.append("")
        return "\n".join(lines), "text/markdown"
    raise ValueError(f"Unsupported export format: {fmt}")
