# Settings API

This document describes the backend REST API for the generic settings system.

## Admin Endpoints

### GET /api/settings
List all settings. Optional query parameters:
- `key`: filter by setting key.
- `scope`: filter by scope (`SYSTEM` or `USER`).
- `user_id`: filter by user ID or literal `null` for default-user settings.

- `key`, `scope`, `user_id`
- `value`: for `string` or `json` types, text or pretty-printed JSON; omitted for `file` type
- `value_type`, `description`
- `download_url`: URL to download the file value, present only when `value_type` is `file`
Response fields include:
- `key`, `scope`, `user_id`
- `value`: for `string` or `json` types, text or pretty-printed JSON; omitted for `file` type
- `value_type`, `description`
- `value_filename`: original filename for `file` type
- `value_mimetype`: MIME type for `file` type
- `download_url`: URL to download the file value, present only when `value_type` is `file`
- `key`, `scope`, `user_id`
- `value`: for `string` or `json` types, text or pretty-printed JSON; omitted for `file` type
- `value_type`, `description`
- `download_url`: URL to download the file value, present only when `value_type` is `file`

### GET /api/settings/:id
Retrieve a specific setting by its numeric ID.

### GET /api/settings/:id/download
Download the binary file value for a setting of type `file`. Requires only authentication; frontend should enforce any view-based restrictions.
Response `Content-Type` and `Content-Disposition` filename reflect the original MIME type and filename as uploaded.

### POST /api/settings
Create a new setting. If `value_type` is `string` or `json`, send a JSON body:
```json
{
  "key": "theme",
  "scope": "SYSTEM",
  "user_id": null,
  "value": "light",
  "value_type": "string",
  "description": "Default UI theme"
}
```

If you need to upload a file (`value_type = "file"`), use `multipart/form-data`:
```
POST /api/settings
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary...

------WebKitFormBoundary...
Content-Disposition: form-data; name="key"

logo
------WebKitFormBoundary...
Content-Disposition: form-data; name="scope"

SYSTEM
------WebKitFormBoundary...
Content-Disposition: form-data; name="value_type"

file
------WebKitFormBoundary...
Content-Disposition: form-data; name="description"

Company logo image
------WebKitFormBoundary...
Content-Disposition: form-data; name="value"; filename="logo.png"
Content-Type: image/png

<binary-file-bytes>
------WebKitFormBoundary...--
```
If `value_type` is `json`, the `value` must be valid JSON or the request will be rejected with a 400 error.

### PUT /api/settings/:id
Update an existing setting. Body same as POST. If `value_type` is `json`, the `value` must be valid JSON or the request will be rejected with a 400 error.

### DELETE /api/settings/:id
Delete a setting by ID.

## User Endpoints

Endpoints under `/api/settings/my` operate on the current authenticated user:

### GET /api/settings/my
Get effective settings for the current user. Returns an array of objects with:
- `key`, `value`, `value_type`, `description`, `source` (`system`, `default`, or `user`).

### GET /api/settings/my/:key
Get the effective setting for the current user by key.

### POST /api/settings/my/:key
Set or override a personal setting for the current user. Body:
```json
{
  "value": "dark",
  "value_type": "string",
  "description": "User preferred theme"
}
```

### DELETE /api/settings/my/:key
Remove personal override for the current user (restores default value).