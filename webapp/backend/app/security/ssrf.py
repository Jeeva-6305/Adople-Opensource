"""SSRF protection utilities for validating target URLs and resolved IPs."""

import ipaddress
import socket
from urllib.parse import urlparse


BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata",
    "169.254.169.254",
}


class SSRFError(ValueError):
    """Raised when a URL fails SSRF validation."""


def _is_disallowed_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_url_ssrf(url: str) -> str:
    """Validate that a URL is HTTP(S) and does not resolve to internal/private IPs."""
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https"):
        raise SSRFError("Only http:// and https:// URLs are allowed.")
    if not parsed.hostname:
        raise SSRFError("URL must include a valid hostname.")

    hostname = parsed.hostname.lower()
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise SSRFError(f"Access to internal hostname '{hostname}' is blocked.")

    try:
        ipaddress.ip_address(hostname)
        if _is_disallowed_ip(hostname):
            raise SSRFError(f"Access to private or reserved IP '{hostname}' is blocked.")
        return url
    except ValueError:
        pass

    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise SSRFError(f"Could not resolve hostname '{hostname}': {exc}") from exc

    if not addr_info:
        raise SSRFError(f"No DNS records found for '{hostname}'.")

    for entry in addr_info:
        resolved_ip = entry[4][0]
        # pyrefly: ignore[bad-argument-type]
        if _is_disallowed_ip(resolved_ip):
            raise SSRFError(f"Hostname '{hostname}' resolves to blocked IP '{resolved_ip}'.")

    return url
