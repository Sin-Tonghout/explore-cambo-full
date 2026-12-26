# Deployment and Operations Plan

## 1. Environments

Maintain separate:

- Local development (AMPPS/MySQL).
- Staging (production-like configuration and sanitized data).
- Production.

Never reuse production secrets in development or commit `.env` files.

## 2. Configuration

Create `.env.example` with placeholders only. Expected configuration categories:

- `NODE_ENV`
- API port and public base URL.
- Database connection string.
- Session secret/key material.
- Web origin and CORS allowlist.
- Media/object-storage credentials.
- Map style/tile provider configuration.
- Routing/geocoding provider keys.
- Email provider settings if notifications are introduced.
- Observability endpoint/keys.

Validate environment variables at process startup. Fail fast on missing required production configuration.

## 3. Database deployment

- Provision MySQL version compatible with selected ORM.
- Create a dedicated least-privilege application user.
- Restrict network access.
- Run reviewed migrations as a controlled release step.
- Back up before schema changes.
- Verify migration result and application health.
- Test point-in-time or backup restoration periodically.

## 4. Web and API

- Deploy web and API as separately configurable applications.
- Use HTTPS.
- Configure trusted origins and secure cookies.
- Set health/readiness checks.
- Configure request/body limits and rate limiting.
- Use rolling or controlled releases with rollback plan.
- Keep API compatibility during web deployment.

## 5. Media

Use object storage for production media rather than local ephemeral disk. Configure:

- Private write access.
- Public read policy only for approved public media.
- Signed URLs for private content.
- Image resizing/optimization.
- Backup and retention.
- Rights metadata and takedown process.

## 6. Maps and external services

Before production:

- Confirm tile/style provider license.
- Add visible attribution.
- Configure key restrictions.
- Monitor quota and cost.
- Confirm coverage and quality in Cambodia.
- Document fallback behavior.
- Do not treat map rendering as a routing service.

## 7. Observability and incidents

- Centralized structured logs.
- Error monitoring with sensitive-data scrubbing.
- API latency/error metrics.
- Database connection and slow-query monitoring.
- Alerts for repeated auth failures, elevated 5xx, and storage/queue failures.
- Incident runbook and contact owner.
- Document restore and rollback procedures.

## 8. Release checklist

- [ ] Staging smoke tests passed.
- [ ] Database backup completed.
- [ ] Migrations reviewed.
- [ ] Secrets configured.
- [ ] HTTPS and secure cookies verified.
- [ ] CORS and rate limits verified.
- [ ] Map attribution and provider quota checked.
- [ ] Accessibility and Khmer rendering reviewed.
- [ ] Security checks passed.
- [ ] Monitoring and alerts enabled.
- [ ] Rollback plan documented.
