import { useState, useEffect } from 'react'
import './App.css'

// 請填入你部署好的 Google Apps Script 網頁應用程式 URL
// 優先從環境變數讀取，若無則使用空字串
const GAS_URL = import.meta.env.VITE_GAS_URL || '';

function App() {
  const [events, setEvents] = useState([]);
  const [newEvent, setNewEvent] = useState({
    summary: '',
    start: '',
    end: '',
    category: '工作',
    description: ''
  });
  const [loading, setLoading] = useState(false);

  // 從 Google Sheets 讀取資料
  const fetchEvents = async () => {
    if (GAS_URL.includes('YOUR_')) return;
    setLoading(true);
    try {
      const res = await fetch(GAS_URL);
      const data = await res.json();
      setEvents(data);
    } catch (err) {
      console.error("讀取失敗:", err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  // 新增事項並存入 Google Sheets
  const handleAddEvent = async (e) => {
    e.preventDefault();
    const eventToAdd = { ...newEvent, id: Date.now().toString() };
    
    setLoading(true);
    try {
      await fetch(GAS_URL, {
        method: 'POST',
        body: JSON.stringify(eventToAdd)
      });
      setEvents([...events, eventToAdd]);
      setNewEvent({ summary: '', start: '', end: '', category: '工作', description: '' });
    } catch (err) {
      console.error("儲存失敗:", err);
    }
    setLoading(false);
  };

  // 匯出為 .ics 檔案
  const exportToICS = () => {
    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//My Calendar//OrderSystem//EN\n";
    
    events.forEach(event => {
      const start = event.start.replace(/[-:]/g, '');
      const end = event.end.replace(/[-:]/g, '');
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `UID:${event.id}\n`;
      icsContent += `SUMMARY:${event.summary}\n`;
      icsContent += `DTSTART:${start}T000000Z\n`;
      icsContent += `DTEND:${end}T000000Z\n`;
      icsContent += `CATEGORIES:${event.category}\n`;
      icsContent += `DESCRIPTION:${event.description}\n`;
      icsContent += "END:VEVENT\n";
    });
    
    icsContent += "END:VCALENDAR";

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', 'calendar-events.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 匯入 .ics 檔案
  const importICS = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target.result;
      const lines = content.split('\n');
      const importedEvents = [];
      let currentEvent = null;

      lines.forEach(line => {
        if (line.startsWith('BEGIN:VEVENT')) currentEvent = {};
        if (line.startsWith('SUMMARY:')) currentEvent.summary = line.replace('SUMMARY:', '').trim();
        if (line.startsWith('DTSTART:')) currentEvent.start = line.replace('DTSTART:', '').substring(0, 8);
        if (line.startsWith('DTEND:')) currentEvent.end = line.replace('DTEND:', '').substring(0, 8);
        if (line.startsWith('CATEGORIES:')) currentEvent.category = line.replace('CATEGORIES:', '').trim();
        if (line.startsWith('DESCRIPTION:')) currentEvent.description = line.replace('DESCRIPTION:', '').trim();
        if (line.startsWith('END:VEVENT')) {
          currentEvent.id = Date.now() + Math.random().toString();
          importedEvents.push(currentEvent);
        }
      });

      // 同步到 Google Sheets
      if (importedEvents.length > 0) {
        await fetch(GAS_URL, {
          method: 'POST',
          body: JSON.stringify(importedEvents)
        });
        setEvents(importedEvents);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="calendar-app">
      <header>
        <h1>我的 2026 行事曆系統</h1>
        <div className="actions">
          <button onClick={exportToICS}>匯出 .ics</button>
          <label className="button">
            匯入 .ics
            <input type="file" accept=".ics" onChange={importICS} style={{ display: 'none' }} />
          </label>
        </div>
      </header>

      <section className="editor">
        <h2>新增事項</h2>
        <form onSubmit={handleAddEvent}>
          <input 
            type="text" placeholder="事項名稱" required 
            value={newEvent.summary} onChange={e => setNewEvent({...newEvent, summary: e.target.value})} 
          />
          <input 
            type="date" required 
            value={newEvent.start} onChange={e => setNewEvent({...newEvent, start: e.target.value, end: e.target.value})} 
          />
          <select 
            value={newEvent.category} onChange={e => setNewEvent({...newEvent, category: e.target.value})}
          >
            <option value="工作">工作</option>
            <option value="個人">個人</option>
            <option value="緊急">緊急</option>
            <option value="其他">其他</option>
          </select>
          <textarea 
            placeholder="備註描述" 
            value={newEvent.description} onChange={e => setNewEvent({...newEvent, description: e.target.value})}
          />
          <button type="submit" disabled={loading}>
            {loading ? '處理中...' : '儲存到 Google Sheets'}
          </button>
        </form>
      </section>

      <section className="calendar-view">
        <h2>事項列表</h2>
        {events.length === 0 ? <p>目前沒有任何事項</p> : (
          <table className="event-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>事項</th>
                <th>分類</th>
                <th>描述</th>
              </tr>
            </thead>
            <tbody>
              {events.map(ev => (
                <tr key={ev.id}>
                  <td>{ev.start}</td>
                  <td>{ev.summary}</td>
                  <td><span className={`tag ${ev.category}`}>{ev.category}</span></td>
                  <td>{ev.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

export default App
