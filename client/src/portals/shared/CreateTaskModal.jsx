import { useState } from 'react';
import { TASK_ASSIGNEES, TASK_STATUSES } from '../../seed/user.seed';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/ui/Modal';

export default function CreateTaskModal({ onClose }) {
  const { createTask } = useWorkspace();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [assignee, setAssignee] = useState(TASK_ASSIGNEES[0]);
  const [status, setStatus] = useState(TASK_STATUSES[0]);
  const [due, setDue] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a task title');
      return;
    }
    createTask({
      title: title.trim(),
      desc: desc.trim(),
      assignee,
      status,
      due: due || 'Not set',
      tag: 'General',
    });
    onClose();
  }

  return (
    <Modal title="Create a task" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>Task title *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Review attendance page"
          />
        </div>
        <div className="field">
          <label>Description</label>
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="What needs to be done?"
          />
        </div>
        <div className="field">
          <label>Assign to</label>
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            {TASK_ASSIGNEES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {TASK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Due date</label>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn">
            Create task
          </button>
        </div>
      </form>
    </Modal>
  );
}
