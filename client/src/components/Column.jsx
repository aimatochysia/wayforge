import React, { useState } from 'react';
import { Droppable } from '@hello-pangea/dnd';
import TaskCard from './TaskCard';

export default function Column({
  column,
  tasks,
  allTasks,
  dragHandleProps,
  onUpdateColumn,
  onDeleteColumn,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}) {
  const [editing, setEditing] = useState(false);
  const [titleValue, setTitleValue] = useState(column.title);
  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const handleTitleSave = async () => {
    if (titleValue.trim() && titleValue.trim() !== column.title) {
      await onUpdateColumn(column.id, titleValue.trim());
    } else {
      setTitleValue(column.title);
    }
    setEditing(false);
  };

  const handleTitleKeyDown = (e) => {
    if (e.key === 'Enter') handleTitleSave();
    if (e.key === 'Escape') { setTitleValue(column.title); setEditing(false); }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onAddTask(newTaskTitle.trim(), column.id, null);
    setNewTaskTitle('');
    setAddingTask(false);
  };

  return (
    <div className="column">
      <div className="column-header" {...dragHandleProps}>
        <span className="drag-handle">⠿</span>
        {editing ? (
          <input
            autoFocus
            className="column-title-input"
            value={titleValue}
            onChange={e => setTitleValue(e.target.value)}
            onBlur={handleTitleSave}
            onKeyDown={handleTitleKeyDown}
          />
        ) : (
          <h2 className="column-title" onClick={() => setEditing(true)}>{column.title}</h2>
        )}
        <button
          className="btn btn-danger-icon"
          title="Delete column"
          onClick={() => { if (window.confirm(`Delete column "${column.title}"?`)) onDeleteColumn(column.id); }}
        >✕</button>
      </div>

      <Droppable droppableId={column.id} type="TASK" isCombineEnabled>
        {(provided, snapshot) => (
          <div
            className={`task-list${snapshot.isDraggingOver ? ' task-list-over' : ''}`}
            ref={provided.innerRef}
            {...provided.droppableProps}
          >
            {tasks.map((task, index) => (
              <TaskCard
                key={task.id}
                task={task}
                index={index}
                allTasks={allTasks}
                onUpdateTask={onUpdateTask}
                onDeleteTask={onDeleteTask}
                onAddTask={onAddTask}
                depth={0}
              />
            ))}
            {provided.placeholder}
            {tasks.length === 0 && !snapshot.isDraggingOver && (
              <div className="empty-column">Drop tasks here</div>
            )}
          </div>
        )}
      </Droppable>

      <div className="column-footer">
        {!addingTask ? (
          <button className="btn btn-ghost add-task-btn" onClick={() => setAddingTask(true)}>
            + Add task
          </button>
        ) : (
          <form className="add-task-form" onSubmit={handleAddTask}>
            <input
              autoFocus
              className="add-task-input"
              placeholder="Task title…"
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setAddingTask(false)}
            />
            <div className="add-task-actions">
              <button className="btn btn-primary" type="submit">Add</button>
              <button className="btn btn-ghost" type="button" onClick={() => setAddingTask(false)}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
