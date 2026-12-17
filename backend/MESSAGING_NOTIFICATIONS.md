# Messaging and notifications API

All `/api/messages` and `/api/notifications` endpoints require the existing
`Authorization: Bearer <JWT>` header.

## Notifications

- `GET /api/notifications?limit=20&before=<ISO-date>` — newest-first history.
- `GET /api/notifications/unread-count` — returns `{ count }`.
- `PATCH /api/notifications/:notificationId/read` — mark one as read.
- `PATCH /api/notifications/read-all` — mark all as read.
- `DELETE /api/notifications/:notificationId` — delete one.
- `GET /api/notifications/preferences` and
  `PUT /api/notifications/preferences` — read/update boolean preferences for
  `job_application`, `interview`, `job_posting`, and `message`. Unset values
  default to enabled.

Job applications notify the job owner, new job postings notify other users
unless they disabled that category, and new messages notify the recipient.
Interview workflows are not present in this backend yet; when one is added, it
can call `notifyInterviewScheduled` from `utils/notificationService.js`.

Employer application review is available through the authenticated job
application endpoints:

- `GET /admin/job/posted` — current employer's jobs with applicant counts.
- `GET /job-applications/mine` — current user's applications and status history.
- `GET /job-applications/jobs/:jobId` — applicants for a job owned by the
  authenticated employer.
- `POST /job-applications/:applicationId/view` — mark an application viewed;
  the candidate is notified once and an initial `Viewed` status is recorded.
- `GET /job-applications/:applicationId/resume` — log a resume view and return
  its upload URL; the candidate is notified on the first view.
- `PATCH /job-applications/:applicationId/status` with
  `{ "status": "Shortlisted" }` — update an application to `Viewed`,
  `Shortlisted`, `Interview`, `Offer`, or `Rejected`. Candidates receive an
  in-app notification and the status timeline is appended. `Rejected` is
  terminal: a conversation is created if needed, closed with a final employer
  message, and neither participant can send further messages.

## Messaging

- `POST /api/messages/conversations/:recipientId` — get or create a direct
  conversation.
- `GET /api/messages/conversations` — conversation list, latest message,
  unread count, current online status, and participant profile details.
- Conversation responses include `participants` (also available as
  `participantIds` for compatibility) and `otherParticipant`. Each participant
  contains `_id`, `username`, `full_name`, and `feature_selection`; responses
  also include `jobSeeker` and `employer` identity objects when those account
  roles are present. Conversation documents also store participant `userId`,
  `username`, and `full_name` snapshots alongside `participantIds`.
  Existing conversations are backfilled when listed or when their message
  history is opened.
  `otherParticipant.displayName` is tailored to the
  authenticated viewer: job seekers see the employer's organization name, and
  employers see the applicant's username/full name. Employer identity objects
  include `organizationName` when available from their profile or job postings.
- `POST /api/messages/conversations/:recipientId` may include `{ "jobId": "..." }`
  when started from an employer's application review; the server verifies the
  applicant/job relationship and stores the applied-for position as context.
- `GET /api/messages/conversations/:conversationId/messages?limit=30&before=<ISO-date>`
  — fetch a page of messages, oldest-first within the returned page. The
  response includes both participant identity objects, and each message keeps
  `senderId` while adding a `sender` object with username and full name.
- `POST /api/messages/conversations/:conversationId/messages` with
  `{ "content": "..." }` — send a message (1–5000 characters).
- `PATCH /api/messages/conversations/:conversationId/read` — mark incoming
  messages as read.
- `PATCH /api/messages/:messageId/delivered` — record delivery to the
  authenticated conversation recipient. The sender receives a
  `message:delivered` socket event.
- Rejection closes a conversation and emits `conversation:closed`.
- `GET /api/messages/unread-count` — total unread messages.
- `DELETE /api/messages/:messageId` — soft-delete a message sent by you.

## Socket.IO

Connect using the JWT as `auth: { token: "<JWT>" }`. The server emits:

- `notification:new`
- `message:new`, `message:delivered`, `message:read`, and `message:deleted`
- `presence:online` and `presence:offline` with `{ userId }`
- `typing` with `{ conversationId, userId, isTyping }`

Clients can send `message:send` with `{ conversationId, content }`. An optional
acknowledgement receives `{ success, data }` or `{ success: false, message }`.
Send `typing:start` or `typing:stop` with `{ conversationId }`; membership is
checked before the event is delivered.
