# Security and Privacy

## 1. Security objectives

Protect user accounts, private itineraries, submitted content, administrative functions, and platform infrastructure.

## 2. Authentication and sessions

- Hash passwords using a current, well-maintained password hashing algorithm and appropriate parameters.
- Use secure, HTTP-only, same-site cookies for browser sessions where appropriate.
- Store only hashed session identifiers/tokens server-side.
- Rotate session identifiers after login and privilege changes.
- Support logout/revocation and expiry.
- Add CSRF protection for cookie-authenticated mutations.
- Use generic login/recovery responses to reduce account enumeration.
- Rate-limit login, registration, recovery, and verification flows.

## 3. Authorization

- Deny by default.
- Check permission on every protected API request.
- Enforce trip ownership/membership at the service layer.
- Distinguish read and edit permissions.
- Never rely on hidden buttons or frontend route guards.
- Admin actions require explicit permission and audit logging.
- Share links must be unguessable, stored hashed, scoped, expirable, and revocable.

## 4. Input and output

- Validate path, query, body, and uploaded data.
- Use parameterized database access through the ORM.
- Escape/encode untrusted content at output boundaries.
- Sanitize rich text with an allowlist if rich text is supported.
- Set body size limits and reject unexpected content types.
- Avoid leaking internal IDs or private fields unnecessarily.

## 5. Upload security

- Allowlist supported formats.
- Verify file signatures; do not trust filename or MIME header alone.
- Limit size and dimensions.
- Generate server-side filenames.
- Store outside executable web roots or in object storage.
- Scan files where feasible.
- Require authorization and ownership checks.
- Strip sensitive metadata where appropriate.
- Apply rate limits and quotas.

## 6. Infrastructure

- Keep `.env` files out of Git.
- Use least-privilege database accounts in production.
- Separate development, staging, and production secrets.
- Enforce HTTPS.
- Configure CORS narrowly.
- Set secure headers.
- Keep dependencies patched and review lockfile changes.
- Back up database and media; test restore procedures.
- Do not expose database ports publicly.

## 7. Privacy

- Collect only data required for a feature.
- Explain what profile, location, and trip data is stored.
- Request location permission only when needed; offer manual location entry.
- Provide account deletion/export process according to applicable policy.
- Define retention for logs, uploads, and deleted accounts.
- Avoid logging passwords, session tokens, precise location history, or private trip contents.
- Restrict analytics and third-party scripts.

## 8. Threat review

Review at minimum:

- Broken object-level authorization on trips and submissions.
- Account takeover and credential stuffing.
- Stored/reflected XSS in stories and reviews.
- CSRF and session fixation.
- Upload abuse and malicious files.
- API scraping and denial of service.
- Privilege escalation in admin routes.
- Secret leakage in logs/client bundles.
- Map-provider key misuse.
- Dependency and supply-chain vulnerabilities.

Use OWASP API Security guidance as a baseline: https://owasp.org/API-Security/
