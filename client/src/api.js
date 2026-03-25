const BASE = '/api';

const req = async (url, opts = {}) => {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
};

export const api = {
  // Candidates
  getCandidates: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return req(`/candidates${q ? '?' + q : ''}`);
  },
  getCandidate: (id) => req(`/candidates/${id}`),
  createCandidate: (data) => req('/candidates', { method: 'POST', body: JSON.stringify(data) }),
  updateCandidate: (id, data) => req(`/candidates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCandidate: (id) => req(`/candidates/${id}`, { method: 'DELETE' }),
  addNote: (id, data) => req(`/candidates/${id}/notes`, { method: 'POST', body: JSON.stringify(data) }),
  deleteNote: (candidateId, noteId) => req(`/candidates/${candidateId}/notes/${noteId}`, { method: 'DELETE' }),
  updateStage: (id, data) => req(`/candidates/${id}/stage`, { method: 'POST', body: JSON.stringify(data) }),

  // Fields
  getFields: () => req('/fields'),
  getAllFields: () => req('/fields/all'),
  createField: (data) => req('/fields', { method: 'POST', body: JSON.stringify(data) }),
  updateField: (id, data) => req(`/fields/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteField: (id) => req(`/fields/${id}`, { method: 'DELETE' }),

  // Reports
  getSummary: () => req('/reports/summary'),
  getDemographics: () => req('/reports/demographics'),
  getSalary: () => req('/reports/salary'),
  getPipeline: () => req('/reports/pipeline'),

  // Import
  previewCSV: (csv) => req('/import/preview', { method: 'POST', body: JSON.stringify({ csv }) }),
  runImport: (csv) => req('/import/run', { method: 'POST', body: JSON.stringify({ csv }) }),
};
