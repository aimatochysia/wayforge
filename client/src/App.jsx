import React, { useEffect, useState, useCallback } from 'react';
import Board from './components/Board';
import * as api from './api';

export default function App() {
  const [board, setBoard] = useState({ columnOrder: [], columns: {}, tasks: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchBoard = useCallback(async () => {
    try {
      const data = await api.getBoard();
      setBoard(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBoard(); }, [fetchBoard]);

  // --- Column handlers ---

  const handleAddColumn = async (title) => {
    const col = await api.createColumn(title);
    setBoard(prev => ({
      ...prev,
      columns: { ...prev.columns, [col.id]: col },
      columnOrder: [...prev.columnOrder, col.id],
    }));
  };

  const handleUpdateColumn = async (id, title) => {
    const updated = await api.updateColumn(id, title);
    setBoard(prev => ({
      ...prev,
      columns: { ...prev.columns, [id]: { ...prev.columns[id], title: updated.title } },
    }));
  };

  const handleDeleteColumn = async (id) => {
    await api.deleteColumn(id);
    setBoard(prev => {
      const columns = { ...prev.columns };
      const tasks = { ...prev.tasks };
      // Remove all tasks belonging to this column
      Object.keys(tasks).forEach(tid => {
        if (tasks[tid].columnId === id) delete tasks[tid];
      });
      delete columns[id];
      return { ...prev, columns, tasks, columnOrder: prev.columnOrder.filter(cid => cid !== id) };
    });
  };

  // --- Task handlers ---

  const handleAddTask = async (title, columnId, parentId = null) => {
    const task = await api.createTask(title, columnId, parentId);
    setBoard(prev => {
      const tasks = { ...prev.tasks, [task.id]: task };
      const columns = { ...prev.columns };
      if (parentId) {
        const parent = { ...tasks[parentId], subtaskIds: [...(tasks[parentId]?.subtaskIds || []), task.id] };
        tasks[parentId] = parent;
      } else {
        columns[columnId] = {
          ...columns[columnId],
          taskIds: [...columns[columnId].taskIds, task.id],
        };
      }
      return { ...prev, tasks, columns };
    });
  };

  const handleUpdateTask = async (id, updates) => {
    const updated = await api.updateTask(id, updates);
    setBoard(prev => ({
      ...prev,
      tasks: { ...prev.tasks, [id]: { ...prev.tasks[id], ...updated } },
    }));
  };

  const handleDeleteTask = async (id) => {
    await api.deleteTask(id);
    setBoard(prev => {
      const tasks = { ...prev.tasks };
      const columns = { ...prev.columns };
      const task = tasks[id];
      if (!task) return prev;

      // Collect all descendant ids to remove
      const toDelete = new Set();
      const collect = (tid) => {
        toDelete.add(tid);
        (tasks[tid]?.subtaskIds || []).forEach(collect);
      };
      collect(id);

      toDelete.forEach(tid => delete tasks[tid]);

      if (task.parentId && tasks[task.parentId]) {
        tasks[task.parentId] = {
          ...tasks[task.parentId],
          subtaskIds: tasks[task.parentId].subtaskIds.filter(sid => !toDelete.has(sid)),
        };
      } else if (columns[task.columnId]) {
        columns[task.columnId] = {
          ...columns[task.columnId],
          taskIds: columns[task.columnId].taskIds.filter(tid => !toDelete.has(tid)),
        };
      }
      return { ...prev, tasks, columns };
    });
  };

  // --- Drag and drop handler ---

  const handleDragEnd = useCallback(async (result) => {
    const { destination, source, draggableId, type, combine } = result;

    if (!destination && !combine) return;

    // Column reorder
    if (type === 'COLUMN') {
      if (!destination) return;
      if (destination.droppableId === source.droppableId && destination.index === source.index) return;
      const newOrder = Array.from(board.columnOrder);
      newOrder.splice(source.index, 1);
      newOrder.splice(destination.index, 0, draggableId);
      setBoard(prev => ({ ...prev, columnOrder: newOrder }));
      try {
        await api.reorderColumns(newOrder);
      } catch (e) {
        fetchBoard();
      }
      return;
    }

    // Dropping task ONTO another task (make subtask via combine)
    if (combine) {
      const taskId = draggableId;
      const targetId = combine.draggableId;
      if (taskId === targetId) return;

      const task = board.tasks[taskId];
      const target = board.tasks[targetId];
      if (!task || !target) return;

      // Prevent circular
      let cur = target.parentId;
      while (cur) {
        if (cur === taskId) return;
        cur = board.tasks[cur]?.parentId;
      }

      // Optimistic update
      setBoard(prev => {
        const tasks = { ...prev.tasks };
        const columns = { ...prev.columns };
        const t = { ...tasks[taskId] };

        // Remove from old location
        if (t.parentId) {
          tasks[t.parentId] = { ...tasks[t.parentId], subtaskIds: tasks[t.parentId].subtaskIds.filter(id => id !== taskId) };
        } else {
          columns[t.columnId] = { ...columns[t.columnId], taskIds: columns[t.columnId].taskIds.filter(id => id !== taskId) };
        }

        t.parentId = targetId;
        tasks[taskId] = t;
        tasks[targetId] = { ...tasks[targetId], subtaskIds: [...tasks[targetId].subtaskIds, taskId] };
        return { ...prev, tasks, columns };
      });

      try {
        await api.updateTask(taskId, { parentId: targetId });
      } catch (e) {
        fetchBoard();
      }
      return;
    }

    // Task move within/between columns
    const sourceColId = source.droppableId;
    const destColId = destination.droppableId;

    if (sourceColId === destColId && source.index === destination.index) return;

    const sourceCol = board.columns[sourceColId];
    const destCol = board.columns[destColId];
    if (!sourceCol || !destCol) return;

    const task = board.tasks[draggableId];
    if (!task) return;

    // Optimistic update
    setBoard(prev => {
      const tasks = { ...prev.tasks };
      const columns = { ...prev.columns };

      const srcTaskIds = Array.from(columns[sourceColId].taskIds);
      srcTaskIds.splice(source.index, 1);

      if (sourceColId === destColId) {
        srcTaskIds.splice(destination.index, 0, draggableId);
        columns[sourceColId] = { ...columns[sourceColId], taskIds: srcTaskIds };
      } else {
        const dstTaskIds = Array.from(columns[destColId].taskIds);
        dstTaskIds.splice(destination.index, 0, draggableId);
        columns[sourceColId] = { ...columns[sourceColId], taskIds: srcTaskIds };
        columns[destColId] = { ...columns[destColId], taskIds: dstTaskIds };
        tasks[draggableId] = { ...tasks[draggableId], columnId: destColId };
      }

      return { ...prev, tasks, columns };
    });

    try {
      if (sourceColId === destColId) {
        const newTaskIds = Array.from(board.columns[sourceColId].taskIds);
        newTaskIds.splice(source.index, 1);
        newTaskIds.splice(destination.index, 0, draggableId);
        await api.reorderTasks(sourceColId, newTaskIds);
      } else {
        const srcIds = board.columns[sourceColId].taskIds.filter(id => id !== draggableId);
        const dstIds = Array.from(board.columns[destColId].taskIds);
        dstIds.splice(destination.index, 0, draggableId);
        await api.updateTask(draggableId, { columnId: destColId });
        await api.reorderTasks(sourceColId, srcIds);
        await api.reorderTasks(destColId, dstIds);
      }
    } catch (e) {
      fetchBoard();
    }
  }, [board, fetchBoard]);

  // --- Export / Import ---

  const handleExport = () => api.exportBoard().catch(e => setError(e.message));

  const handleImport = async (data) => {
    try {
      const imported = await api.importBoard(data);
      setBoard(imported);
    } catch (e) {
      setError(e.message);
    }
  };

  if (loading) return <div className="loading">Loading board…</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <Board
      board={board}
      onDragEnd={handleDragEnd}
      onAddColumn={handleAddColumn}
      onUpdateColumn={handleUpdateColumn}
      onDeleteColumn={handleDeleteColumn}
      onAddTask={handleAddTask}
      onUpdateTask={handleUpdateTask}
      onDeleteTask={handleDeleteTask}
      onExport={handleExport}
      onImport={handleImport}
    />
  );
}
