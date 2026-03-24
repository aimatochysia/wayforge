const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export const getBoard = () => request('/columns');

export const createColumn = (title) =>
  request('/columns', { method: 'POST', body: { title } });

export const updateColumn = (id, title) =>
  request(`/columns/${id}`, { method: 'PUT', body: { title } });

export const deleteColumn = (id) =>
  request(`/columns/${id}`, { method: 'DELETE' });

export const reorderColumns = (columnIds) =>
  request('/columns/reorder', { method: 'PUT', body: { columnIds } });

export const reorderTasks = (columnId, taskIds) =>
  request(`/columns/${columnId}/reorder`, { method: 'PUT', body: { taskIds } });

export const createTask = (title, columnId, parentId = null) =>
  request('/tasks', { method: 'POST', body: { title, columnId, parentId } });

export const updateTask = (id, updates) =>
  request(`/tasks/${id}`, { method: 'PUT', body: updates });

export const deleteTask = (id) =>
  request(`/tasks/${id}`, { method: 'DELETE' });

export const exportBoard = async () => {
  const res = await fetch(`${BASE}/export`);
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'wayforge-board.json';
  a.click();
  URL.revokeObjectURL(url);
};

export const importBoard = (data) =>
  request('/import', { method: 'POST', body: data });
