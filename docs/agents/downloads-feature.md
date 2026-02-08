# Downloads Feature Agent Documentation

## Overview
The Downloads Feature Agent manages the lifecycle of offline-ready audio for research papers. This includes the UI for tracking downloads, the frontend state for persistence, and backend logic for storage cleanup.

## User Flows

### 1. Downloading a Paper
- **Trigger**: User clicks the "Download" icon (or "Play" on a paper without audio) in the "Discover" or "Library" view.
- **Action**:
    - If the paper doesn't have audio, a backend `ingest` task is triggered.
    - The paper is added to the "Downloads" list with a `downloading` status.
    - A progress indicator (spinner or bar) is shown.
- **Completion**: When the backend signals audio is ready (via polling or status check), the status transitions to `completed`.

### 2. Managing Completed Downloads
- **View**: Users can access all downloaded papers in the "Downloads" section of the sidebar.
- **Actions**:
    - **Play**: Launch the audio player for the selected paper.
    - **Delete**: Remove the paper from the downloads list and trigger backend cleanup.

### 3. Deleting a Download
- **Trigger**: User clicks "Delete" on a download item.
- **Backend Action**:
    - The API deletes all MP3 files associated with the paper's sections.
    - The `audio_url` fields in the database are cleared.
- **Frontend Action**: The item is removed from the local `downloads` state.

## Frontend State Model

### Persistence
The download state is persisted in `localStorage` to ensure it survives page reloads.

### Schema
```typescript
interface DownloadItem {
  id: string;
  title: string;
  authors: string[];
  status: 'downloading' | 'completed' | 'failed';
  progress: number; // 0 to 100
  addedAt: number; // timestamp
}

interface DownloadsState {
  items: Record<string, DownloadItem>; // keyed by paperId
}
```

## Backend File Lifecycle

### Storage Location
Audio files are stored in `apps/web/public/audio/`.

### Cleanup Logic
An idempotent `DELETE /api/v1/papers/{paper_id}/audio` endpoint responsible for:
1. Identifying all `audio_url` values for the paper's sections.
2. Deleting the files from the filesystem.
3. Updating the database to set `audio_url = null`.

## Failure and Recovery Scenarios

- **Ingestion Error**: If the worker fails to generate audio, the frontend status marks the item as `failed`. The user is offered a "Retry" button.
- **Stale State**: On reload, the frontend checks the status of all `downloading` items against the API to resume tracking or mark as `completed`.
- **Orphaned Files**: If a file exists on disk but not in the DB, it is ignored by the app. The storage cleanup rule ensures that UI-driven deletions always clean up the disk.
