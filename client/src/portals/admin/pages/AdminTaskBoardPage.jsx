import { useState } from 'react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import TaskBoardView from '../../shared/TaskBoardView';
import ProjectFinanceModal from '../components/ProjectFinanceModal';

export default function AdminTaskBoardPage() {
  const { projects } = useWorkspace();
  const [activeProjectId, setActiveProjectId] = useState(null);

  const activeProjects = projects.filter((p) => p.m.some((m) => m.status !== 'Paid'));

  const projectsHeader = (
    <div style={{ marginBottom: 16 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Active projects</h2>
      <div className="grid two">
        {activeProjects.map((project) => (
          <button
            key={project.id}
            type="button"
            className="card card-button"
            onClick={() => setActiveProjectId(project.id)}
          >
            <b>{project.n}</b>
            <br />
            <span className="muted">View tasks and financial details</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <TaskBoardView headerExtra={projectsHeader} />
      {activeProjectId && (
        <ProjectFinanceModal
          projectId={activeProjectId}
          onClose={() => setActiveProjectId(null)}
        />
      )}
    </>
  );
}
