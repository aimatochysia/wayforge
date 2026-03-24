import React, { useRef, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import Column from './Column';

export default function Board({
  board,
  onDragEnd,
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onExport,
  onImport,
}) {
  const [newColTitle, setNewColTitle] = useState('');
  const [addingCol, setAddingCol] = useState(false);
  const fileInputRef = useRef(null);

  const handleAddColumn = async (e) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    await onAddColumn(newColTitle.trim());
    setNewColTitle('');
    setAddingCol(false);
  };

  const handleImportFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        onImport(data);
      } catch {
        alert('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">🔥 Wayforge</h1>
        <div className="toolbar">
          <button className="btn btn-secondary" onClick={onExport}>⬇ Export</button>
          <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>⬆ Import</button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          {!addingCol && (
            <button className="btn btn-primary" onClick={() => setAddingCol(true)}>+ Add Column</button>
          )}
          {addingCol && (
            <form className="inline-form" onSubmit={handleAddColumn}>
              <input
                autoFocus
                className="inline-input"
                placeholder="Column title…"
                value={newColTitle}
                onChange={e => setNewColTitle(e.target.value)}
                onKeyDown={e => e.key === 'Escape' && setAddingCol(false)}
              />
              <button className="btn btn-primary" type="submit">Add</button>
              <button className="btn btn-ghost" type="button" onClick={() => setAddingCol(false)}>✕</button>
            </form>
          )}
        </div>
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="board" type="COLUMN" direction="horizontal">
          {(provided) => (
            <div
              className="board"
              ref={provided.innerRef}
              {...provided.droppableProps}
            >
              {board.columnOrder.map((colId, index) => {
                const column = board.columns[colId];
                if (!column) return null;
                const tasks = (column.taskIds || [])
                  .map(tid => board.tasks[tid])
                  .filter(Boolean);
                return (
                  <Draggable key={colId} draggableId={colId} index={index}>
                    {(drag, snapshot) => (
                      <div
                        ref={drag.innerRef}
                        {...drag.draggableProps}
                        className={`column-wrapper${snapshot.isDragging ? ' column-dragging' : ''}`}
                      >
                        <Column
                          column={column}
                          tasks={tasks}
                          allTasks={board.tasks}
                          dragHandleProps={drag.dragHandleProps}
                          onUpdateColumn={onUpdateColumn}
                          onDeleteColumn={onDeleteColumn}
                          onAddTask={onAddTask}
                          onUpdateTask={onUpdateTask}
                          onDeleteTask={onDeleteTask}
                        />
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
}
