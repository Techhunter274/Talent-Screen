import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

const FIELD_TYPES = [
  { value: 'text', label: 'Text (single line)' },
  { value: 'textarea', label: 'Text Area (multi-line)' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Radio Choices (single select)' },
];

const BLANK_FIELD = { field_label: '', field_type: 'text', options: [], required: false, sort_order: 0 };

function FieldForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ ...BLANK_FIELD, ...initial });
  const [optionInput, setOptionInput] = useState('');

  const addOption = () => {
    const val = optionInput.trim();
    if (!val) return;
    setForm(prev => ({ ...prev, options: [...(prev.options || []), val] }));
    setOptionInput('');
  };

  const removeOption = (i) => {
    setForm(prev => ({ ...prev, options: prev.options.filter((_, idx) => idx !== i) }));
  };

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 20, marginBottom: 16 }}>
      <div className="form-grid" style={{ marginBottom: 16 }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label required">Field Label</label>
          <input
            className="form-input"
            placeholder="e.g. Current Job Title"
            value={form.field_label}
            onChange={e => setForm(prev => ({ ...prev, field_label: e.target.value }))}
          />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Field Type</label>
          <select
            className="form-select"
            value={form.field_type}
            onChange={e => setForm(prev => ({ ...prev, field_type: e.target.value, options: [] }))}
          >
            {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {/* Options for select type */}
      {form.field_type === 'select' && (
        <div className="form-group">
          <label className="form-label">Answer Options</label>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input
              className="form-input"
              placeholder="Add option and press Enter"
              value={optionInput}
              onChange={e => setOptionInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOption(); } }}
            />
            <button className="btn btn-ghost" onClick={addOption} type="button">Add</button>
          </div>
          {(form.options || []).length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {form.options.map((opt, i) => (
                <span
                  key={i}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    padding: '4px 10px', background: 'var(--card)', border: '1px solid var(--border)',
                    borderRadius: 20, fontSize: 12, color: 'var(--text)'
                  }}
                >
                  {opt}
                  <button
                    type="button"
                    onClick={() => removeOption(i)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, padding: 0, lineHeight: 1 }}
                  >×</button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 8 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--text-muted)' }}>
          <input
            type="checkbox"
            checked={form.required}
            onChange={e => setForm(prev => ({ ...prev, required: e.target.checked }))}
            style={{ accentColor: 'var(--accent)' }}
          />
          Required field
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label className="form-label" style={{ margin: 0 }}>Sort Order</label>
          <input
            className="form-input"
            type="number"
            style={{ width: 70 }}
            value={form.sort_order}
            onChange={e => setForm(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
          />
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={() => onSave(form)}>Save Field</button>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const showToast = useToast();

  const load = () => {
    api.getAllFields().then(f => { setFields(f); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (form) => {
    if (!form.field_label.trim()) { showToast('Field label is required', 'error'); return; }
    try {
      await api.createField(form);
      showToast('Custom field added');
      setShowAdd(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to create field', 'error');
    }
  };

  const handleEdit = async (id, form) => {
    try {
      await api.updateField(id, form);
      showToast('Field updated');
      setEditingId(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update', 'error');
    }
  };

  const handleToggle = async (field) => {
    try {
      await api.updateField(field.id, { ...field, active: !field.active });
      showToast(field.active ? 'Field deactivated' : 'Field activated');
      load();
    } catch {
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this field? It will be hidden from the screening form but data is retained.')) return;
    try {
      await api.deleteField(id);
      showToast('Field deactivated');
      load();
    } catch {
      showToast('Failed', 'error');
    }
  };

  const typeLabel = (t) => FIELD_TYPES.find(ft => ft.value === t)?.label || t;

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Custom Fields</h2>
          <p>Add, edit, or deactivate screening form fields without any development work</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setShowAdd(true); setEditingId(null); }}>
          + Add Field
        </button>
      </div>

      <div className="page-body">
        {/* Info callout */}
        <div style={{
          background: 'var(--accent-dim)',
          border: '1px solid rgba(56,189,248,0.2)',
          borderRadius: 10,
          padding: '14px 18px',
          marginBottom: 24,
          display: 'flex',
          gap: 12,
          alignItems: 'flex-start'
        }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>ℹ</span>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--accent)', fontSize: 13, marginBottom: 3 }}>Configurable Screening Fields</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Custom fields appear at the bottom of the screening form. Deactivating a field hides it from new screenings but preserves all previously captured data.
              The 23 standard fields from the original form are always present and cannot be removed.
            </div>
          </div>
        </div>

        {/* Add new field form */}
        {showAdd && (
          <FieldForm
            initial={BLANK_FIELD}
            onSave={handleAdd}
            onCancel={() => setShowAdd(false)}
          />
        )}

        {loading ? (
          <div className="loading">Loading fields…</div>
        ) : (
          <>
            {/* Standard (built-in) fields */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', marginBottom: 12 }}>
                Standard Fields (23) — Read-Only
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                {[
                  'Candidate Name', 'Email', 'LinkedIn URL', 'Gender', 'Race', 'Province',
                  'Willing to Relocate', 'Education', 'Years of Experience', 'Current Company',
                  'Reason for Leaving & Motivation', 'Notice Period', 'Current Salary',
                  'Benefits', 'Salary Expectation', 'Business Unit', 'Role(s) Considered',
                  'General Notes', 'TAS', 'TSS', 'Source', 'Source (Other)', 'Agency Name'
                ].map(f => (
                  <div
                    key={f}
                    style={{
                      padding: '8px 12px',
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: 6,
                      fontSize: 12,
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                  >
                    <span style={{ color: 'var(--accent-green)', fontSize: 10 }}>✓</span>
                    {f}
                  </div>
                ))}
              </div>
            </div>

            {/* Custom fields */}
            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', marginBottom: 12 }}>
                Custom Fields ({fields.length})
              </div>

              {fields.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">⊕</div>
                  <h3>No custom fields yet</h3>
                  <p>Add fields to extend the screening form for your team's needs</p>
                  <button className="btn btn-primary mt-4" onClick={() => setShowAdd(true)}>+ Add First Field</button>
                </div>
              ) : (
                <div className="card" style={{ padding: 0 }}>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Field Label</th>
                          <th>Type</th>
                          <th>Options</th>
                          <th>Required</th>
                          <th>Order</th>
                          <th>Status</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {fields.map(field => (
                          editingId === field.id ? (
                            <tr key={field.id} style={{ cursor: 'default' }}>
                              <td colSpan={7} style={{ padding: 0 }}>
                                <FieldForm
                                  initial={field}
                                  onSave={(form) => handleEdit(field.id, form)}
                                  onCancel={() => setEditingId(null)}
                                />
                              </td>
                            </tr>
                          ) : (
                            <tr key={field.id} style={{ cursor: 'default', opacity: field.active ? 1 : 0.5 }}>
                              <td style={{ fontWeight: 600 }}>{field.field_label}</td>
                              <td className="text-muted" style={{ fontSize: 12 }}>{typeLabel(field.field_type)}</td>
                              <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 200 }}>
                                {field.options?.length
                                  ? <span className="truncate" style={{ display: 'block' }}>{field.options.join(', ')}</span>
                                  : <span style={{ color: 'var(--text-dim)' }}>—</span>
                                }
                              </td>
                              <td>
                                {field.required
                                  ? <span style={{ color: 'var(--accent-red)', fontSize: 12, fontWeight: 600 }}>Required</span>
                                  : <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>Optional</span>}
                              </td>
                              <td className="text-muted">{field.sort_order}</td>
                              <td>
                                <span
                                  className="badge"
                                  style={{
                                    background: field.active ? 'var(--accent-green-dim)' : 'rgba(100,116,139,0.1)',
                                    color: field.active ? 'var(--accent-green)' : '#64748b'
                                  }}
                                >
                                  {field.active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(field.id)}>Edit</button>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleToggle(field)}
                                    style={{ color: field.active ? 'var(--accent-amber)' : 'var(--accent-green)' }}
                                  >
                                    {field.active ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
