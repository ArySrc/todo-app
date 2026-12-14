# Tasks - Minimal Todo App

A responsive, accessible todo web application built with HTML, CSS, and vanilla JavaScript using browser `localStorage` for persistence.

## Features

- **Local Storage Persistence**: Tasks, filter/sort preferences, and theme selection are saved automatically in `localStorage`.
- **Light & Dark Themes**: Matches the minimal neutral palette and toggles cleanly between light and dark modes.
- **Task Metadata**: Optional priority (`Normal`, `High`, `Low`) and due date with automatic overdue highlighting.
- **Inline Editing**: Edit any task inline via the `Edit` button or by double-clicking the task text (`Enter` to save, `Escape` to cancel).
- **Filter, Search & Sort**: Filter by `All`, `Active`, or `Completed`, search by keyword, and sort by newest, oldest, priority, or due date.
- **Undo Recovery**: Deleting a task or clearing completed tasks shows an undo toast to restore accidental removals.

## Storage Keys

- `todo_app_tasks_v1`: JSON array of task objects
- `todo_app_theme_v1`: `"light"` or `"dark"`
- `todo_app_prefs_v1`: JSON object with `filter` and `sort`

## Running Locally

Open `index.html` directly in any modern browser, or serve the `todo-app` folder with any static HTTP server.

[Download source ZIP](https://github.com/ArySrc/todo-app/archive/refs/heads/main.zip)
