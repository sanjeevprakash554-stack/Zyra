import Pill from '../../components/ui/Pill';
import { getMonthGrid } from '../../utils/dateTime';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const { calendarEvents } = useWorkspace();
  const { showToast } = useToast();
  const { firstDay, totalDays } = getMonthGrid(2026, 11);

  const blanks = Array.from({ length: firstDay }, (_, i) => i);
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Calendar</h1>
          <div className="muted">See deadlines, meetings and planned work in one place.</div>
        </div>
        <button
          className="btn secondary"
          onClick={() => showToast('Calendar event creation can be connected to PostgreSQL next.')}
        >
          ＋ Add event
        </button>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>December 2026</h2>
          <Pill tone="blue">Month view</Pill>
        </div>
        <div className="calendar">
          {DAY_NAMES.map((name) => (
            <div key={name} className="dayname">
              {name}
            </div>
          ))}
          {blanks.map((b) => (
            <div key={`blank-${b}`} />
          ))}
          {days.map((d) => (
            <div key={d} className={`day ${d === 30 ? 'today' : ''}`}>
              <b>{d}</b>
              {(calendarEvents[d] || []).map((ev) => (
                <span key={ev.title} className={`event ${ev.tone}`}>
                  {ev.title}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <p className="footer-note">
        Calendar items are seeded from <code>seed/shared.seed.js</code>.
      </p>
    </div>
  );
}
