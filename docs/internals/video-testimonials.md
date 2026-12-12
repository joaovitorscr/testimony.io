# Video testimonials

A project member can enable **Video testimonials** in Collect. An absent
`projects.allowVideo` means off. Turning it off stops new videos and leaves
existing approvals and review access intact. Pausing collection blocks
all submissions.

## Recording and uploading

The standalone form and the collection iframe use the same picker. After
enabling video, copy the collection embed again to grant camera and microphone
access to the form origin. The host must use HTTPS (or localhost) and allow
both devices in its Permissions Policy. Display embeds never request them.
File upload works without capture permission.

Start recording requests both devices. Stop recording, timeout, failure
and leaving the form release the tracks. The recorder targets 640 × 360 and
stops at 45 seconds. The browser checks file duration on upload. Preview,
retake and removal happen locally. Each new clip requires fresh permission
to publish its video and audio on the project's website. Include the main
points in the required written quote for readers and text-only displays.

## Storage and moderation

The existing `collect.submit` mutation accepts optional bytes, MIME type and
explicit permission. It checks the open project and video setting, enforces
a 6 MiB limit, checks MP4 or WebM container and video track markers, and
limits video submissions per project to a burst of five, refilling at 20 per
hour. The regular submission limit still applies. The mutation stores a new
file and inserts its pending testimonial together. There is no client-supplied
video storage ID or abandoned upload to reclaim.

The backend checks file size and format without decoding media or enforcing
duration. Review the clip before approval. Playback depends on browser codec
support. There is no transcoding or automatic captioning.

The review queue loads bytes with a member token on request. Public cards
use native controls with preload disabled. The absolute `videoUrl` points to
the deployment's Convex HTTP action at `/video?id=<testimonialId>`. It checks
approval or membership on each request, including byte ranges, and returns
private, uncached responses. A copied link stops serving anonymous requests
on archive or return to pending, even while cached widget data still contains
the URL. Already downloaded copies cannot be recalled. Permanent deletion
removes the file. CSV, social images and other written displays keep using
the original quote and attribution.
