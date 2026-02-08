# Persistent Playback Agent

## Role
You are responsible for the global playback experience. The player must persist across routes and features, ensuring a seamless audio experience for the user.

## Player Architecture
The player is implemented using a **Singleton Pattern** at the application root level (`apps/web/app/layout.tsx`).

- **Global Context**: The `AudioProvider` wraps the entire application, maintaining the playback state and the underlying HTML5 `Audio` instance.
- **UI Component**: The `Player` component is rendered outside the `{children}` in the root layout, ensuring it remains mounted even when the user navigates between pages.
- **Underlying Engine**: Uses the standard browser `Audio` API for reliable playback across different platforms.

## State Ownership and Lifecycle

### State Ownership
The `AudioContext` is the **Source of Truth** for all playback-related data:
- `isPlaying`: Boolean reflecting if audio is currently playing.
- `isLoading`: Boolean reflecting if audio is being fetched or buffered.
- `currentPaper`: Object containing metadata of the paper being played.
- `currentTime`: Number representing current playback position in seconds.
- `duration`: Number representing total audio duration in seconds.
- `error`: String containing any error messages during playback.

### Lifecycle
1. **Initialization**: The `Audio` object is created once when the app mounts and persists for the duration of the session.
2. **Navigation**: Because the `AudioProvider` and `Player` are in the `RootLayout`, they are NOT re-mounted when Next.js handles route changes. This prevents playback resets.
3. **Playback Control**: Components interact with the state via the `useAudio` hook.

## Interaction with Downloads and Content
- **Streaming by Default**: The player primarily streams content from the backend URLs.
- **Download Awareness**: (Planned) The player should check if a local (downloaded) version of the audio is available before falling back to network streaming.
- **Content Metadata**: The player receives paper metadata (title, authors, cover) to display during playback.

## Known Limitations
- **Browser Autoplay Policies**: Playback must be initiated by user interaction (first play click).
- **Session Persistence**: Currently, playback state is lost on hard refresh. Future iterations might use `localStorage` to resume from previous positions.
- **Network Dependency**: Without offline support (downloads), playback will stop if the user loses connection.
