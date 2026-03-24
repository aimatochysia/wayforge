const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const DATA_FILE = path.join(__dirname, 'data', 'board.json');

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// --- Persistence ---

function loadBoard() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(raw);
    if (!data.columnOrder) data.columnOrder = [];
    if (!data.columns) data.columns = {};
    if (!data.tasks) data.tasks = {};
    return data;
  } catch {
    return { columnOrder: [], columns: {}, tasks: {} };
  }
}

function saveBoard(board) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(board, null, 2), 'utf8');
}

let board = loadBoard();

// --- Helpers ---

function deleteTaskRecursive(taskId, boardData) {
  const task = boardData.tasks[taskId];
  if (!task) return;
  (task.subtaskIds || []).forEach(subId => deleteTaskRecursive(subId, boardData));
  delete boardData.tasks[taskId];
}

function allSubtasksDone(taskId, boardData) {
  const task = boardData.tasks[taskId];
  if (!task) return true;
  if (!(task.subtaskIds || []).length) return true;
  return task.subtaskIds.every(subId => {
    const sub = boardData.tasks[subId];
    return sub && sub.done && allSubtasksDone(subId, boardData);
  });
}

function wouldCreateCycle(taskId, proposedParentId, boardData) {
  let current = proposedParentId;
  while (current) {
    if (current === taskId) return true;
    const t = boardData.tasks[current];
    current = t ? t.parentId : null;
  }
  return false;
}

// --- Column Routes ---

// GET /api/columns
app.get('/api/columns', (req, res) => {
  res.json({
    columnOrder: board.columnOrder,
    columns: board.columns,
    tasks: board.tasks,
  });
});

// PUT /api/columns/reorder  (must be before /api/columns/:id)
app.put('/api/columns/reorder', (req, res) => {
  const { columnIds } = req.body;
  if (!Array.isArray(columnIds)) {
    return res.status(400).json({ error: 'columnIds must be an array' });
  }
  board.columnOrder = columnIds;
  saveBoard(board);
  res.json({ columnOrder: board.columnOrder });
});

// POST /api/columns
app.post('/api/columns', (req, res) => {
  const { title } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'title is required' });
  }
  const id = `col-${uuidv4()}`;
  const column = { id, title: title.trim(), taskIds: [] };
  board.columns[id] = column;
  board.columnOrder.push(id);
  saveBoard(board);
  res.status(201).json(column);
});

// PUT /api/columns/:id
app.put('/api/columns/:id', (req, res) => {
  const { id } = req.params;
  if (!board.columns[id]) {
    return res.status(404).json({ error: 'Column not found' });
  }
  const { title } = req.body;
  if (title !== undefined) {
    board.columns[id].title = title.trim();
  }
  saveBoard(board);
  res.json(board.columns[id]);
});

// PUT /api/columns/:id/reorder
app.put('/api/columns/:id/reorder', (req, res) => {
  const { id } = req.params;
  if (!board.columns[id]) {
    return res.status(404).json({ error: 'Column not found' });
  }
  const { taskIds } = req.body;
  if (!Array.isArray(taskIds)) {
    return res.status(400).json({ error: 'taskIds must be an array' });
  }
  board.columns[id].taskIds = taskIds;
  saveBoard(board);
  res.json(board.columns[id]);
});

// DELETE /api/columns/:id
app.delete('/api/columns/:id', (req, res) => {
  const { id } = req.params;
  if (!board.columns[id]) {
    return res.status(404).json({ error: 'Column not found' });
  }
  const col = board.columns[id];
  col.taskIds.forEach(taskId => deleteTaskRecursive(taskId, board));
  delete board.columns[id];
  board.columnOrder = board.columnOrder.filter(cId => cId !== id);
  saveBoard(board);
  res.json({ deleted: id });
});

// --- Task Routes ---

// POST /api/tasks
app.post('/api/tasks', (req, res) => {
  const { title, columnId, parentId } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'title is required' });
  }
  if (!columnId || !board.columns[columnId]) {
    return res.status(400).json({ error: 'valid columnId is required' });
  }
  if (parentId && !board.tasks[parentId]) {
    return res.status(400).json({ error: 'parentId task not found' });
  }
  const id = `task-${uuidv4()}`;
  const task = {
    id,
    title: title.trim(),
    done: false,
    parentId: parentId || null,
    subtaskIds: [],
    columnId,
  };
  board.tasks[id] = task;

  if (parentId) {
    board.tasks[parentId].subtaskIds.push(id);
  } else {
    board.columns[columnId].taskIds.push(id);
  }
  saveBoard(board);
  res.status(201).json(task);
});

// PUT /api/tasks/:id
app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  if (!board.tasks[id]) {
    return res.status(404).json({ error: 'Task not found' });
  }
  const task = board.tasks[id];
  const { title, done, parentId, columnId } = req.body;

  if (title !== undefined) {
    task.title = title.trim();
  }

  if (done !== undefined) {
    if (done && !allSubtasksDone(id, board)) {
      return res.status(400).json({ error: 'Cannot mark done: not all subtasks are done' });
    }
    task.done = done;
  }

  if (parentId !== undefined && parentId !== task.parentId) {
    if (parentId !== null && !board.tasks[parentId]) {
      return res.status(400).json({ error: 'parentId task not found' });
    }
    if (parentId !== null && wouldCreateCycle(id, parentId, board)) {
      return res.status(400).json({ error: 'Would create circular reference' });
    }

    // Remove from old parent/column
    if (task.parentId) {
      const oldParent = board.tasks[task.parentId];
      if (oldParent) {
        oldParent.subtaskIds = oldParent.subtaskIds.filter(sid => sid !== id);
      }
    } else {
      const oldCol = board.columns[task.columnId];
      if (oldCol) {
        oldCol.taskIds = oldCol.taskIds.filter(tid => tid !== id);
      }
    }

    task.parentId = parentId;

    if (parentId !== null) {
      board.tasks[parentId].subtaskIds.push(id);
    } else {
      const targetColumnId = columnId || task.columnId;
      if (board.columns[targetColumnId]) {
        board.columns[targetColumnId].taskIds.push(id);
        task.columnId = targetColumnId;
      }
    }
  }

  if (columnId !== undefined && columnId !== task.columnId && !task.parentId) {
    if (!board.columns[columnId]) {
      return res.status(400).json({ error: 'columnId not found' });
    }
    const oldCol = board.columns[task.columnId];
    if (oldCol) {
      oldCol.taskIds = oldCol.taskIds.filter(tid => tid !== id);
    }
    board.columns[columnId].taskIds.push(id);
    task.columnId = columnId;
  }

  saveBoard(board);
  res.json(task);
});

// DELETE /api/tasks/:id
app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  if (!board.tasks[id]) {
    return res.status(404).json({ error: 'Task not found' });
  }
  const task = board.tasks[id];

  // Remove from parent/column
  if (task.parentId) {
    const parent = board.tasks[task.parentId];
    if (parent) {
      parent.subtaskIds = parent.subtaskIds.filter(sid => sid !== id);
    }
  } else {
    const col = board.columns[task.columnId];
    if (col) {
      col.taskIds = col.taskIds.filter(tid => tid !== id);
    }
  }

  deleteTaskRecursive(id, board);
  saveBoard(board);
  res.json({ deleted: id });
});

// --- Export / Import ---

app.get('/api/export', (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="wayforge-board.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(board, null, 2));
});

app.post('/api/import', (req, res) => {
  const data = req.body;
  if (!data.columnOrder || !data.columns || !data.tasks) {
    return res.status(400).json({ error: 'Invalid board format' });
  }
  board = data;
  saveBoard(board);
  res.json(board);
});

app.listen(PORT, () => {
  console.log(`Wayforge server running on http://localhost:${PORT}`);
});
