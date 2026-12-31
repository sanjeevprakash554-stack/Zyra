import { useState } from 'react';
import Pill from '../../components/ui/Pill';
import Modal from '../../components/ui/Modal';
import { getMonthGrid } from '../../utils/dateTime';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const { calendarEvents, holidays, addCalendarEvent } = useWorkspace();
  const { showToast } = useToast();
  const { firstDay, totalDays } = getMonthGrid(2026, 11);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('30');
  const [category, setCategory] = useState('blue');

  const blanks = Array.from({ length: firstDay }, (_, i) => i);
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);

  const decHolidays = holidays.filter((h) => h.holidayDate?.startsWith('2026-12-'));

  async function handleAddEvent(e) {
    e.preventDefault();
    const dayNum = Number(dayOfMonth);
    if (!title.trim() || !Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
      showToast('Enter an event title and valid day (1–31)');
      return;
    }
    await addCalendarEvent({ title: title.trim(), dayOfMonth: dayNum, category });
    setTitle('');
    setModalOpen(false);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Calendar</h1>
          <div className="muted">See deadlines, meetings, and company holidays in one place.</div>
        </div>
        <button className="btn secondary" onClick={() => setModalOpen(true)}>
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
          {days.map((d) => {
            const dayIso = `2026-12-${String(d).padStart(2, '0')}`;
            const dayHolidays = decHolidays.filter((h) => h.holidayDate === dayIso);
            return (
              <div key={d} className={`day ${d === 30 ? 'today' : ''}`}>
                <b>{d}</b>
                {dayHolidays.map((h) => (
                  <span key={`hol-${h.id}`} className="event green">
                    Holiday: {h.name}
                  </span>
                ))}
                {(calendarEvents[d] || []).map((ev, idx) => (
                  <span key={ev.id || `${ev.title}-${idx}`} className={`event ${ev.tone}`}>
                    {ev.title}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {modalOpen && (
        <Modal title="Add calendar event" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleAddEvent}>
            <div className="field">
              <label>Event title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly payroll review"
              />
            </div>
            <div className="field">
              <label>Day in December 2026 *</label>
              <input
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="blue">Meeting</option>
                <option value="green">Task / Milestone</option>
                <option value="orange">Deadline / Payroll</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn">
                Save event
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
