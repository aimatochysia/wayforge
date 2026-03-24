import React, { useState } from 'react';
import { Draggable } from '@hello-pangea/dnd';

function allDescendantsDone(taskId, allTasks) {
  const task = allTasks[taskId];
  if (!task) return true;
  if (!task.subtaskIds || task.subtaskIds.length === 0) return true;
  return task.subtaskIds.every(sid => {
    const sub = allTasks[sid];
    return sub && sub.done && allDescendantsDone(sid, allTasks);
  });
}

export default function TaskCard({
  task,
  index,
  allTasks,
  onUpdateTask,
  onDeleteTask,
  onAddTask,
  depth,
}) {
  const [editing, setEditing] = useState(false);
  const [titleValue, setTitleValue] = useState(task.title);
  const [collapsed, setCollapsed] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [subtaskTitle, setSubtaskTitle] = useState('');

  const hasSubtasks = task.subtaskIds && task.subtaskIds.length > 0;
  const canMarkDone = !hasSubtasks || allDescendantsDone(task.id, allTasks);

  const handleTitleSave = async () => {
    if (titleValue.trim() && titleValue.trim() !== task.title) {
      await onUpdateTask(task.id, { title: titleValue.trim() });
    } else {
      setTitleValue(task.title);
    }
    setEditing(false);
  };

  const handleTitleKeyDown = (e) => {
    if (e.key === 'Enter') handleTitleSave();
    if (e.key === 'Escape') { setTitleValue(task.title); setEditing(false); }
  };

  const handleToggleDone = async () => {
    if (!canMarkDone && !task.done) return;
    await onUpdateTask(task.id, { done: !task.done });
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!subtaskTitle.trim()) return;
    await onAddTask(subtaskTitle.trim(), task.columnId, task.id);
    setSubtaskTitle('');
    setAddingSubtask(false);
    setCollapsed(false);
  };

  const subtasks = (task.subtaskIds || []).map(sid => allTasks[sid]).filter(Boolean);

  const card = (
    <div className={`task-card${task.done ? ' task-done' : ''}${depth > 0 ? ' task-subtask' : ''}`}>
      <div className="task-card-main">
        <div className="task-card-left">
          {hasSubtasks && (
            <button
              className="btn btn-ghost collapse-btn"
              onClick={() => setCollapsed(c => !c)}
              title={collapsed ? 'Expand' : 'Collapse'}
            >
              {collapsed ? '▶' : '▼'}
            </button>
          )}
          <input
            type="checkbox"
            className="task-checkbox"
            checked={task.done}
            onChange={handleToggleDone}
            disabled={!canMarkDone && !task.done}
            title={!canMarkDone && !task.done ? 'Complete all subtasks first' : ''}
          />
          {editing ? (
            <input
              autoFocus
              className="task-title-input"
              value={titleValue}
              onChange={e => setTitleValue(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={handleTitleKeyDown}
            />
          ) : (
            <span className="task-title" onClick={() => setEditing(true)}>
              {task.title}
            </span>
          )}
        </div>
        <div className="task-card-actions">
          <button
            className="btn btn-ghost task-action-btn"
            title="Add subtask"
            onClick={() => { setAddingSubtask(a => !a); setCollapsed(false); }}
          >⊕</button>
          <button
            className="btn btn-danger-icon task-action-btn"
            title="Delete task"
            onClick={() => { if (window.confirm(`Delete "${task.title}"?`)) onDeleteTask(task.id); }}
          >✕</button>
        </div>
      </div>

      {addingSubtask && (
        <form className="add-subtask-form" onSubmit={handleAddSubtask}>
          <input
            autoFocus
            className="add-task-input"
            placeholder="Subtask title…"
            value={subtaskTitle}
            onChange={e => setSubtaskTitle(e.target.value)}
            onKeyDown={e => e.key === 'Escape' && setAddingSubtask(false)}
          />
          <div className="add-task-actions">
            <button className="btn btn-primary" type="submit">Add</button>
            <button className="btn btn-ghost" type="button" onClick={() => setAddingSubtask(false)}>Cancel</button>
          </div>
        </form>
      )}

      {hasSubtasks && !collapsed && (
        <div className="subtask-list">
          {subtasks.map((sub, idx) => (
            <TaskCard
              key={sub.id}
              task={sub}
              index={idx}
              allTasks={allTasks}
              onUpdateTask={onUpdateTask}
              onDeleteTask={onDeleteTask}
              onAddTask={onAddTask}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );

  // Only top-level tasks (depth === 0) are Draggable in the column Droppable
  if (depth === 0) {
    return (
      <Draggable draggableId={task.id} index={index}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...provided.dragHandleProps}
            className={`draggable-task${snapshot.isDragging ? ' task-dragging' : ''}${snapshot.combineTargetFor ? ' task-combine-target' : ''}`}
          >
            {card}
          </div>
        )}
      </Draggable>
    );
  }

  return card;
}
