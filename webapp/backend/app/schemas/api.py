"""Pydantic request and response schemas for Scrapling Studio."""

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ScrapeRequest(BaseModel):
    url: str = Field(..., description="Target HTTP/HTTPS URL to scrape")
    method: Literal["fetcher", "stealthy"] = Field(default="fetcher", description="Scraping method")
    css_selector: Optional[str] = Field(default=None, description="Optional CSS selector")
    xpath_selector: Optional[str] = Field(default=None, description="Optional XPath selector")
    custom_fields: Dict[str, str] = Field(default_factory=dict, description="Mapping of field_name -> CSS selector")
    timeout: int = Field(default=30, ge=1, le=120, description="Request timeout in seconds")
    headless: bool = Field(default=True, description="Run browser in headless mode (for stealthy)")


class CrawlRequest(BaseModel):
    start_url: str = Field(..., description="Starting HTTP/HTTPS URL to crawl")
    allowed_domains: List[str] = Field(default_factory=list, description="Allowed domains")
    max_pages: int = Field(default=10, ge=1, le=200, description="Maximum pages to crawl")
    max_depth: int = Field(default=2, ge=1, le=10, description="Maximum crawl depth")
    concurrency: int = Field(default=4, ge=1, le=16, description="Concurrent requests")
    respect_robots: bool = Field(default=True, description="Respect robots.txt")


class SettingsUpdate(BaseModel):
    default_timeout: Optional[int] = Field(default=None, ge=1, le=120)
    default_browser_mode: Optional[Literal["headless", "headed"]] = None
    default_concurrency: Optional[int] = Field(default=None, ge=1, le=16)
    max_pages: Optional[int] = Field(default=None, ge=1, le=200)
    output_format: Optional[Literal["json", "jsonl", "csv", "xml", "markdown"]] = None
