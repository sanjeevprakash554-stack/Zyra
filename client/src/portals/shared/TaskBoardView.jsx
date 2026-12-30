import { useState } from 'react';
import { ROLES } from '../../config/roles';
import { TASK_ASSIGNEES, TASK_STATUSES } from '../../seed/user.seed';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import Pill from '../../components/ui/Pill';
import CreateTaskModal from './CreateTaskModal';

export default function TaskBoardView({ headerExtra = null }) {
  const { role } = useAuth();
  const { tasks, moveTask } = useWorkspace();

  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const query = search.trim().toLowerCase();

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Task board</h1>
          <div className="muted">Move work through each stage. Create a card and update its status.</div>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>
          ＋ Add task
        </button>
      </div>

      {role === ROLES.ADMIN && (
        <div className="toolbar">
          <input
            placeholder="Search tasks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
            <option value="all">All assignees</option>
            {TASK_ASSIGNEES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      )}

      {headerExtra}

      <div className="board">
        {TASK_STATUSES.map((status) => {
          const list = tasks.filter(
            (t) =>
              t.status === status &&
              `${t.title} ${t.desc}`.toLowerCase().includes(query) &&
              (assigneeFilter === 'all' || t.assignee === assigneeFilter)
          );

          return (
            <div className="lane" key={status}>
              <div className="lane-head">
                <span>{status}</span>
                <span className="lane-count">{list.length}</span>
              </div>
              {list.length ? (
                list.map((t) => (
                  <div className="task" key={t.id}>
                    <h3>{t.title}</h3>
                    <p>{t.desc}</p>
                    <div style={{ marginBottom: 10 }}>
                      <Pill tone="blue">{t.tag}</Pill>
                    </div>
                    <div className="task-foot">
                      <span>
                        {t.assignee} · {t.due}
                      </span>
                      <select
                        aria-label="Change task status"
                        value={t.status}
                        onChange={(e) => moveTask(t.id, e.target.value)}
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty">No tasks</div>
              )}
            </div>
          );
        })}
      </div>

      <p className="footer-note">
        Tip: change the status dropdown on a card to move it between columns.
      </p>

      {modalOpen && <CreateTaskModal onClose={() => setModalOpen(false)} />}
    </div>
  );
}
