# Employer signup configuration

Employer signup requires a one-time email link. Configure SMTP in the backend
environment before starting the server:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
SMTP_FROM=Hiring Portal <no-reply@example.com>
FRONTEND_BASE_URL=http://localhost:5173
```

`SMTP_FROM` is optional and defaults to `SMTP_USER`. Use the production frontend
URL for `FRONTEND_BASE_URL` when deploying. The verification link expires after
15 minutes, and successful verification can be used to finish signup for one
hour.

The employer email must use the declared organization domain, which must also
match the organization's website. Common personal email providers are rejected.
GSTIN, PAN, and patent certificate uploads are optional; uploaded documents are
stored under the backend's ignored `private_uploads` directory, not the public
static uploads path. Organization logos are public profile images.
