# Wayforge 🔥

A full-stack Trello-style project management board built with React + Vite (frontend) and Express (backend).

## Features

- **Kanban columns** — create, rename, reorder, and delete columns
- **Tasks** — add tasks to columns with inline editing and done/undone toggle
- **Subtasks** — nest tasks inside tasks (unlimited depth), shown as a tree
- **Drag & drop** — reorder columns and tasks, drag tasks between columns, or drop a task *onto* another task to make it a subtask
- **Smart done state** — a task's checkbox is disabled until all its subtasks are completed
- **Export / Import** — download the full board as JSON or restore from a file
- **Persistent storage** — the server auto-saves every change to `server/data/board.json`

## Quick Start

### 1. Install all dependencies

```bash
npm run install:all
```

### 2. Run in development mode

```bash
npm run dev
```

This starts:
- Express API server on **http://localhost:3001**
- Vite dev server (React) on **http://localhost:5173**

Open **http://localhost:5173** in your browser.

## Project Structure

```
wayforge/
├── package.json          # root – concurrently runs server + client
├── server/
│   ├── index.js          # Express REST API
│   ├── package.json
│   └── data/
│       └── board.json    # persisted board state
└── client/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── App.css
        ├── api.js
        └── components/
            ├── Board.jsx
            ├── Column.jsx
            └── TaskCard.jsx
```

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/columns` | Return full board state |
| POST | `/api/columns` | Create column `{ title }` |
| PUT | `/api/columns/:id` | Rename column `{ title }` |
| DELETE | `/api/columns/:id` | Delete column + all tasks |
| PUT | `/api/columns/reorder` | Reorder columns `{ columnIds }` |
| PUT | `/api/columns/:id/reorder` | Reorder tasks in column `{ taskIds }` |
| POST | `/api/tasks` | Create task `{ title, columnId, parentId? }` |
| PUT | `/api/tasks/:id` | Update task `{ title?, done?, parentId?, columnId? }` |
| DELETE | `/api/tasks/:id` | Delete task + subtasks recursively |
| GET | `/api/export` | Download board as JSON file |
| POST | `/api/import` | Import board from JSON body |